#![no_std]

#[cfg(not(test))]
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}

/// 1. 3-Row Vertical Denoised ITU-R BT.601 Luma Extraction:
/// Combines rows `y - 2`, `y`, and `y + 2` with `[1, 2, 1] >> 2` vertical smoothing
/// to eliminate horizontal package scratches, plastic film glare, and thermal print dropouts.
#[no_mangle]
pub unsafe extern "C" fn extract_3row_denoised_luma(
    rgba_ptr: *const u8,
    width: usize,
    y: usize,
    height: usize,
    out_gray_ptr: *mut u8,
) {
    let y_prev = if y >= 2 { y - 2 } else { y };
    let y_next = if y + 2 < height { y + 2 } else { y };
    let row_prev = rgba_ptr.add(y_prev * width * 4);
    let row_curr = rgba_ptr.add(y * width * 4);
    let row_next = rgba_ptr.add(y_next * width * 4);

    let mut x = 0usize;
    while x < width {
        let off = x * 4;
        let l_prev = ((*row_prev.add(off) as u32) * 77
            + (*row_prev.add(off + 1) as u32) * 150
            + (*row_prev.add(off + 2) as u32) * 29)
            >> 8;
        let l_curr = ((*row_curr.add(off) as u32) * 77
            + (*row_curr.add(off + 1) as u32) * 150
            + (*row_curr.add(off + 2) as u32) * 29)
            >> 8;
        let l_next = ((*row_next.add(off) as u32) * 77
            + (*row_next.add(off + 1) as u32) * 150
            + (*row_next.add(off + 2) as u32) * 29)
            >> 8;
        *out_gray_ptr.add(x) = ((l_prev + (l_curr << 1) + l_next) >> 2) as u8;
        x += 1;
    }
}

/// 2. Diagonal Skew Scanline Luma Extraction (`±8°` tilted barcode tolerance):
/// Interpolates across `y_start .. y_end` as `x` advances from `0 .. width`.
#[no_mangle]
pub unsafe extern "C" fn extract_diagonal_skew_luma(
    rgba_ptr: *const u8,
    width: usize,
    height: usize,
    y_start: i32,
    y_end: i32,
    out_gray_ptr: *mut u8,
) {
    if width == 0 || height == 0 {
        return;
    }
    let dy = y_end - y_start;
    let w_i32 = width as i32;
    let h_max = (height as i32) - 1;
    let mut x = 0i32;
    while x < w_i32 {
        let mut y = y_start + (dy * x) / w_i32;
        if y < 0 {
            y = 0;
        } else if y > h_max {
            y = h_max;
        }
        let off = ((y as usize) * width + (x as usize)) * 4;
        let luma = ((*rgba_ptr.add(off) as u32) * 77
            + (*rgba_ptr.add(off + 1) as u32) * 150
            + (*rgba_ptr.add(off + 2) as u32) * 29)
            >> 8;
        *out_gray_ptr.add(x as usize) = luma as u8;
        x += 1;
    }
}

/// 3. 1D Integral Bradley-Roth Adaptive Binarizer:
/// Computes O(1) prefix sums into `integral_ptr` (`u32` array of length `width + 1`),
/// then binarizes each pixel against its local window `[x - radius .. x + radius]`
/// scaled by `contrast_pct` (e.g. 94%), completely immune to uneven half-shadow / half-torch glare!
#[no_mangle]
pub unsafe extern "C" fn bradley_adaptive_binarize(
    gray_ptr: *const u8,
    width: usize,
    radius: usize,
    contrast_pct: u32,
    integral_ptr: *mut u32,
    out_bits_ptr: *mut u8,
) -> u32 {
    if width == 0 {
        return 0;
    }
    let mut min_v = 255u32;
    let mut max_v = 0u32;
    let mut sum = 0u32;
    *integral_ptr = 0;

    let mut i = 0usize;
    while i < width {
        let v = *gray_ptr.add(i) as u32;
        if v < min_v {
            min_v = v;
        }
        if v > max_v {
            max_v = v;
        }
        sum += v;
        *integral_ptr.add(i + 1) = sum;
        i += 1;
    }

    let span = max_v.saturating_sub(min_v);
    if span < 22 {
        return 0;
    }

    let mut x = 0usize;
    while x < width {
        let left = if x > radius { x - radius } else { 0 };
        let right = if x + radius + 1 < width { x + radius + 1 } else { width };
        let count = (right - left) as u32;
        let win_sum = *integral_ptr.add(right) - *integral_ptr.add(left);
        let px = *gray_ptr.add(x) as u32;
        // Dark bar (`1`) if pixel * 100 * count < win_sum * contrast_pct
        *out_bits_ptr.add(x) = if (px * 100 * count) < (win_sum * contrast_pct) {
            1
        } else {
            0
        };
        x += 1;
    }
    span
}

/// 4. Sub-Pixel Run-Length Encoding (`RLE`) Extraction:
/// Compresses a binary scanline (`0`/`1` bits) into alternating run widths (`out_runs_ptr: *mut u16`)
/// starting at the first dark bar transition (`0 -> 1`) and writing its X offset to `*out_first_x_ptr`.
#[no_mangle]
pub unsafe extern "C" fn compute_rle_runs(
    bits_ptr: *const u8,
    width: usize,
    out_runs_ptr: *mut u16,
    max_runs: usize,
    out_first_x_ptr: *mut u16,
) -> usize {
    if width < 16 || max_runs == 0 {
        return 0;
    }
    // Find first quiet-zone -> dark-bar transition (0 -> 1)
    let mut start = 1usize;
    while start < width && !(*bits_ptr.add(start) == 1 && *bits_ptr.add(start - 1) == 0) {
        start += 1;
    }
    if start >= width {
        return 0;
    }
    *out_first_x_ptr = start as u16;

    let mut run_count = 0usize;
    let mut cur_bit = 1u8;
    let mut cur_len = 0u16;
    let mut x = start;

    while x < width {
        let b = *bits_ptr.add(x);
        if b == cur_bit {
            cur_len = cur_len.saturating_add(1);
        } else {
            if run_count >= max_runs {
                break;
            }
            *out_runs_ptr.add(run_count) = cur_len;
            run_count += 1;
            cur_bit = b;
            cur_len = 1;
        }
        x += 1;
    }
    if cur_len > 0 && run_count < max_runs {
        *out_runs_ptr.add(run_count) = cur_len;
        run_count += 1;
    }
    run_count
}
