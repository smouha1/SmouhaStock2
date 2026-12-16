(function () {
'use strict';
function g(obj, k1, k2, k3) {
if (obj == null) return undefined;
var v = obj[k1];
if (k2 === undefined || v == null) return v;
v = v[k2];
if (k3 === undefined || v == null) return v;
return v[k3];
}
function nn() {
for (var i = 0; i < arguments.length; i++) {
if (arguments[i] !== null && arguments[i] !== undefined) return arguments[i];
}
return undefined;
}
const NL = String.fromCharCode(10);
const UTF8_BOM = String.fromCharCode(0xFEFF);
const SMOUHA_GATEWAY_URL = atob('aHR0cHM6Ly9zbW91aGEtcGFwcGVyLnN1bnRvbjg1Ny53b3JrZXJzLmRldg==');
const UNSAFE_LOCATION_TYPES = new Set(['RECEIVING', 'PUTAWAY', 'STAGING']);
const PINNED_BRANCH_STORAGE_KEY = 'smouha_pinned_wh_v516';
const KNOWN_BRANCHES_BY_WH = {
'd24a9f96-f6bc-43b0-af78-b7067f0c901c': { id: 'smouha_ds_60', code: 'DS 60', name: 'Smouha DS 60', pepperVendorId: '783758' },
'cc705dbc-d736-4fac-9331-b119b4b3b934': { id: 'wingat_ds_41', code: 'DS 41', name: 'Wingat DS 41', pepperVendorId: '725493' },
'c6216738-99c2-4d81-bfc7-0c2e229d2adc': { id: 'sidi_bishr_ds_26', code: 'DS 26', name: 'Sidi Bishr DS 26', pepperVendorId: '650266' }
};
function getBranchMeta(wh) {
const key = String(wh || '').trim().toLowerCase();
return KNOWN_BRANCHES_BY_WH[key] || null;
}
function getPinnedWarehouseId() {
try { return String(localStorage.getItem(PINNED_BRANCH_STORAGE_KEY) || '').trim(); } catch (e) { return ''; }
}
function setPinnedWarehouseId(wh) {
try {
const clean = String(wh || '').trim();
if (clean) localStorage.setItem(PINNED_BRANCH_STORAGE_KEY, clean);
else localStorage.removeItem(PINNED_BRANCH_STORAGE_KEY);
} catch (e) {}
}
const RECENT_STORAGE_KEY = 'smouha_stock_recent_v54';
const SHIFTS_LIST_STORAGE_KEY = 'smouha_stock_shifts_list_v54';
const PREFS_STORAGE_KEY = 'smouha_stock_prefs_v54';
const MAX_RECENT_ITEMS = 8;
const MAX_SAVED_SHIFTS = 10;
const DMART_REASONS_CONFIG = {
DECREASE: {
defaultCode: 'STOCK_SUBTRACTION',
primary: [
{ code: 'STOCK_SUBTRACTION', label: 'Stock Subtraction', badge: 'Default' },
{ code: 'PRODUCT_EXPIRED', label: 'Product Expired', badge: 'Expiry' },
{ code: 'PRODUCT_DAMAGED', label: 'Product Damaged', badge: 'Damage' },
{ code: 'QUALITY_ISSUE', label: 'Quality Issues', badge: 'Quality' }
],
extra: [
{ code: 'CUSTOMER_REPLACEMENT', label: 'Customer Replacement' },
{ code: 'STORE_INTERNAL_USE', label: 'Store Internal Use' },
{ code: 'STORE_TRANSFER_SUBTRACTION', label: 'Store Transfer Subtraction' },
{ code: 'SUPPLIER_RETURN', label: 'Supplier Return' },
{ code: 'SYSTEM_ERROR', label: 'System Error' },
{ code: 'THEFT', label: 'Theft' },
{ code: 'PACK_TO_UNITS', label: 'Pack to Units' },
{ code: 'DONATION', label: 'Donation' },
{ code: 'SURPRISE_PACKAGE', label: 'Surprise Package' },
{ code: 'EVERYDAY_COFFEE_SALE', label: 'Everyday Coffee Sale' },
{ code: 'ANTIDOTE_COFFEE_SUBTRACTION', label: 'Antidote Coffee Subtraction' },
{ code: 'BUBBLE_TEA_SALE', label: 'Bubble Tea Sale' },
{ code: 'INTERNAL_VENDOR_SUBTRACTION', label: 'Internal Vendor Subtraction' },
{ code: 'RTE_NHOM_VENDOR_SALE', label: 'RTE NHOM Vendor Sale' },
{ code: 'OTHER', label: 'Other' }
]
},
INCREASE: {
defaultCode: 'STOCK_ADDITION',
primary: [
{ code: 'STOCK_ADDITION', label: 'Stock Addition', badge: 'Default' }
],
extra: [
{ code: 'STORE_TRANSFER_ADDITION', label: 'Store Transfer Addition' },
{ code: 'INTERNAL_VENDOR_ADDITION', label: 'Internal Vendor Addition' },
{ code: 'UNITS_TO_PACKS', label: 'Units to Packs' },
{ code: 'DONATION', label: 'Donation' },
{ code: 'SURPRISE_PACKAGE', label: 'Surprise Package' },
{ code: 'OTHER', label: 'Other' }
]
}
};
function getReasonLabel(mode, code) {
const cfg = DMART_REASONS_CONFIG[mode];
if (!cfg) return code;
const all = cfg.primary.concat(cfg.extra);
const found = all.find((r) => r.code === code);
return found ? found.label : code;
}
function escHtml(val) {
return String(nn(val, ''))
.replace(/&/g, '&amp;')
.replace(/</g, '&lt;')
.replace(/>/g, '&gt;')
.replace(/"/g, '&quot;')
.replace(/'/g, '&#39;');
}
// Redacts License Keys & Bearer JWTs from Diagnostic Logs (VULN-08)
function maskLicenseKey(k) {
var s = String(nn(k, '')).trim();
if (s.length <= 8) return '***';
return s.slice(0, 9) + '-****-' + s.slice(-4);
}
function redactSensitiveSecrets(str) {
return String(nn(str, ''))
.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[REDACTED_JWT]')
.replace(/(Smouha(?:Mob|DS60)-[A-Z0-9]{4})-[A-Z0-9]{4}/gi, '$1-****');
}
// Enforces strictly https:// or data:image/ URLs on product images & upgrades http:// CDN links (VULN-04 / V512-IMG-01)
function sanitizeHttpsImageUrl(rawUrl) {
var u = String(nn(rawUrl, '')).trim();
if (!u) return '';
if (u.indexOf('//') === 0) u = 'https:' + u;
if (u.indexOf('http://') === 0) u = 'https://' + u.slice(7);
if (u.indexOf('https://') === 0 || u.indexOf('data:image/') === 0) return u;
return '';
}
// Blocks RFC1918 LAN / Loopback / IPv6-Mapped (::ffff:) / Unique Local (fc/fd) / Metadata SSRF (LEAD-07)
function isSafePublicHttpsWebhook(rawUrl) {
var u = String(nn(rawUrl, '')).trim();
if (u.indexOf('https://') !== 0) return false;
try {
var parsed = new URL(u);
if (parsed.protocol !== 'https:') return false;
var h = (parsed.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
if (!h || h === 'localhost' || h.slice(-6) === '.local' || h.slice(-9) === '.internal') return false;
if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(h)) return false;
if (h === '::1' || h === '0:0:0:0:0:0:0:1' || h === '::' || h.indexOf('::ffff:') !== -1 || h.indexOf('0:0:0:0:0:ffff:') !== -1) return false;
if (/^(fc|fd|fe80:)/i.test(h)) return false;
return true;
} catch (e) {
return false;
}
}
// Native Keystore Encrypted License Key Storage Helper (LEAD-06: Zero plaintext localStorage exposure)
// RT58-03 & RT58-05: Hardware-Backed AndroidKeyStore AES-256-GCM + Pure Volatile RAM Fallback
// Note: Non-sensitive operational data (last 8 Recent items, 10 Shift Sheets, UI preferences) remain in localStorage.
// Zero tokens, JWTs, or license keys are ever written to localStorage or sessionStorage.
function saveSecureLicenseKey(rawKey) {
var clean = String(nn(rawKey, '')).trim();
state.licenseKey = clean;
try { localStorage.removeItem('smouha_license_key'); } catch (e) {}
try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('smouha_ephemeral_key'); } catch (e) {}
if (window.SmouhaNative && typeof window.SmouhaNative.saveEncryptedLicenseKey === 'function') {
try {
window.SmouhaNative.saveEncryptedLicenseKey(clean);
} catch (e) {}
}
}
function readSecureLicenseKey() {
if (window.SmouhaNative && typeof window.SmouhaNative.getEncryptedLicenseKey === 'function') {
try {
var hwKey = String(window.SmouhaNative.getEncryptedLicenseKey() || '').trim();
if (hwKey) {
state.licenseKey = hwKey;
return hwKey;
}
} catch (e) {}
}
// One-time migration from legacy plaintext localStorage if present, then immediately wipe localStorage
try {
var legacy = String(localStorage.getItem('smouha_license_key') || '').trim();
if (legacy) {
localStorage.removeItem('smouha_license_key');
saveSecureLicenseKey(legacy);
return legacy;
}
} catch (e) {}
return state.licenseKey || '';
}
// Neutralizes CSV Formula Injection (=, +, -, @, \t, \r) while keeping negative numbers numeric (VULN-10)
function escCsvCell(val) {
var s = String(nn(val, ''));
if (/^[=+\-@\t\r]/.test(s) && !/^-[0-9]+(\.[0-9]+)?$/.test(s)) {
s = "'" + s;
}
return '"' + s.replace(/"/g, '""') + '"';
}
function formatPrice(val) {
const num = Number(val);
if (!Number.isFinite(num) || num <= 0) return '0';
const str = (typeof val === 'string' && /^\d+(\.\d+)?$/.test(val.trim())) ? val.trim() : String(num);
const dotIdx = str.indexOf('.');
if (dotIdx === -1) return str;
const twoDec = str.slice(0, dotIdx + 3);
return twoDec.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}
function createFreshShiftObject(indexNum, customTitle) {
const nowStr = new Date().toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
return {
id: 'SH-' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100),
title: customTitle || `Shift #${indexNum}`,
startedAt: nowStr,
entries: []
};
}
const state = {
theme: 'stone',
soundEnabled: true,
vibrationEnabled: true,
keepCameraOpen: false,
autoSubmitScan: true,
autoTorch: false,
scannerFormatProfile: 'PRODUCT',
scannerResolutionProfile: 'FAST',
scannerAutoZoom: false,
scannerFast1d: true,
scannerTimingLogs: false,
lastScanMeta: null,
trimLeadingZero: false,
trimSuffixChars: 0,
cameraFacing: 'environment',
defaultCameraZoom: 1,
scanCooldownMs: 1000,
customWebhookUrl: '',
isFetchingLiveProduct: false,
activeNav: 'SCANNER',
currentProduct: null,
lastNotFoundQuery: '',
selectedShelfLocation: null,
recentItems: [],
productCache: new Map(),
diagnosticLogs: [],
shifts: [],
activeShiftIndex: 0,
shiftTimelineExpanded: false,
role: 'FULL',
licenseActive: false,
licenseKey: '',
warehouseId: 'd24a9f96-f6bc-43b0-af78-b7067f0c901c',
remainingSeconds: 0,
selectedDecreaseReason: 'STOCK_SUBTRACTION',
selectedIncreaseReason: 'STOCK_ADDITION',
reasonSheetMode: 'DECREASE',
reasonSheetExpanded: false,
pendingModal: null,
imageRenderToken: 0,
lookupSeq: 0,
typeaheadTimer: null,
typeaheadSeq: 0,
cameraOpen: false,
cameraStream: null,
cameraZoom: 1,
torchOn: false,
scannerLoopTimer: null,
zxingReader: null,
scanLock: false,
lastPreparedCsv: { fileName: 'Smouha-Shift.csv', content: '', summaryText: '' },
zoom: {
scale: 1,
panX: 0,
panY: 0,
dragging: false,
startX: 0,
startY: 0,
pinchStartDist: 0,
pinchStartScale: 1,
pinchMidX: 0,
pinchMidY: 0,
lastTapAt: 0
}
};
function getActiveShift() {
if (!Array.isArray(state.shifts) || state.shifts.length === 0) {
state.shifts = [createFreshShiftObject(1)];
state.activeShiftIndex = 0;
}
if (state.activeShiftIndex < 0 || state.activeShiftIndex >= state.shifts.length) {
state.activeShiftIndex = 0;
}
return state.shifts[state.activeShiftIndex];
}
const el = {
licenseGateOverlay: document.getElementById('licenseGateOverlay'),
gateSubtitleText: document.getElementById('gateSubtitleText'),
gateErrorBox: document.getElementById('gateErrorBox'),
gateErrorText: document.getElementById('gateErrorText'),
gateLicenseInput: document.getElementById('gateLicenseInput'),
btnGateActivate: document.getElementById('btnGateActivate'),
btnGateCopyDeviceId: document.getElementById('btnGateCopyDeviceId'),
btnLicensePopover: document.getElementById('btnLicensePopover'),
licenseDot: document.getElementById('licenseDot'),
licenseStatusLabel: document.getElementById('licenseStatusLabel'),
tokenTimerText: document.getElementById('tokenTimerText'),
mainViewScanner: document.getElementById('mainViewScanner'),
mainViewRecent: document.getElementById('mainViewRecent'),
mainViewShift: document.getElementById('mainViewShift'),
mainViewSettings: document.getElementById('mainViewSettings'),
navBtnScanner: document.getElementById('navBtnScanner'),
navBtnRecent: document.getElementById('navBtnRecent'),
navBtnShift: document.getElementById('navBtnShift'),
navBtnSettings: document.getElementById('navBtnSettings'),
recentCountBadge: document.getElementById('recentCountBadge'),
shiftCountBadge: document.getElementById('shiftCountBadge'),
scanSearchInput: document.getElementById('scanSearchInput'),
btnClearInput: document.getElementById('btnClearInput'),
btnExecSearch: document.getElementById('btnExecSearch'),
typeaheadDropdown: document.getElementById('typeaheadDropdown'),
typeaheadHeaderLabel: document.getElementById('typeaheadHeaderLabel'),
btnCloseTypeahead: document.getElementById('btnCloseTypeahead'),
typeaheadList: document.getElementById('typeaheadList'),
btnToggleCamera: document.getElementById('btnToggleCamera'),
cameraBtnLabel: document.getElementById('cameraBtnLabel'),
cameraDrawer: document.getElementById('cameraDrawer'),
cameraVideo: document.getElementById('cameraVideo'),
cameraWarmupOverlay: document.getElementById('cameraWarmupOverlay'),
cameraFlashOverlay: document.getElementById('cameraFlashOverlay'),
cameraReticleBox: document.getElementById('cameraReticleBox'),
cameraStatusBadge: document.getElementById('cameraStatusBadge'),
btnCameraZoom: document.getElementById('btnCameraZoom'),
btnCameraTorch: document.getElementById('btnCameraTorch'),
liveSyncBanner: document.getElementById('liveSyncBanner'),
liveSyncText: document.getElementById('liveSyncText'),
emptyProductState: document.getElementById('emptyProductState'),
productCardSection: document.getElementById('productCardSection'),
cardFetchProgressBar: document.getElementById('cardFetchProgressBar'),
btnOpenImageZoom: document.getElementById('btnOpenImageZoom'),
prodImageSkeleton: document.getElementById('prodImageSkeleton'),
prodImageSkeletonSku: document.getElementById('prodImageSkeletonSku'),
prodImage: document.getElementById('prodImage'),
prodName: document.getElementById('prodName'),
btnOpenFullInfo: document.getElementById('btnOpenFullInfo'),
prodSku: document.getElementById('prodSku'),
prodBarcode: document.getElementById('prodBarcode'),
prodStatusPill: document.getElementById('prodStatusPill'),
prodOnHandSkeleton: document.getElementById('prodOnHandSkeleton'),
prodOnHand: document.getElementById('prodOnHand'),
prodPriceSkeleton: document.getElementById('prodPriceSkeleton'),
prodPrice: document.getElementById('prodPrice'),
reservedMetricCard: document.getElementById('reservedMetricCard'),
reservedMetricLabel: document.getElementById('reservedMetricLabel'),
prodReservedSkeleton: document.getElementById('prodReservedSkeleton'),
prodReserved: document.getElementById('prodReserved'),
prodLocation: document.getElementById('prodLocation'),
prodExpiry: document.getElementById('prodExpiry'),
btnCopySku: document.getElementById('btnCopySku'),
btnCopyBarcode: document.getElementById('btnCopyBarcode'),
adjustmentCard: document.getElementById('adjustmentCard'),
viewOnlyNotice: document.getElementById('viewOnlyNotice'),
editControlsContainer: document.getElementById('editControlsContainer'),
btnTriggerDecrease: document.getElementById('btnTriggerDecrease'),
btnTriggerIncrease: document.getElementById('btnTriggerIncrease'),
qtyInput: document.getElementById('qtyInput'),
noteInput: document.getElementById('noteInput'),
movementsTotalBadge: document.getElementById('movementsTotalBadge'),
btnRefreshMovements: document.getElementById('btnRefreshMovements'),
movementsView: document.getElementById('movementsView'),
btnLoadOlderMovements: document.getElementById('btnLoadOlderMovements'),
recentView: document.getElementById('recentView'),
btnClearRecent: document.getElementById('btnClearRecent'),
shiftSavedCountBadge: document.getElementById('shiftSavedCountBadge'),
shiftMetaSubtitle: document.getElementById('shiftMetaSubtitle'),
shiftActiveStatusTag: document.getElementById('shiftActiveStatusTag'),
shiftHistoryTabs: document.getElementById('shiftHistoryTabs'),
btnNewShiftSheet: document.getElementById('btnNewShiftSheet'),
shiftTitleInput: document.getElementById('shiftTitleInput'),
shiftRemovedUnits: document.getElementById('shiftRemovedUnits'),
shiftRemovedValue: document.getElementById('shiftRemovedValue'),
shiftAddedUnits: document.getElementById('shiftAddedUnits'),
shiftAddedValue: document.getElementById('shiftAddedValue'),
shiftNetUnits: document.getElementById('shiftNetUnits'),
shiftUniqueSkus: document.getElementById('shiftUniqueSkus'),
btnCopyShiftReport: document.getElementById('btnCopyShiftReport'),
btnExportShiftCsv: document.getElementById('btnExportShiftCsv'),
shiftProductTableContainer: document.getElementById('shiftProductTableContainer'),
btnToggleShiftTimeline: document.getElementById('btnToggleShiftTimeline'),
lblToggleShiftTimeline: document.getElementById('lblToggleShiftTimeline'),
iconTimelineChevron: document.getElementById('iconTimelineChevron'),
shiftLedgerList: document.getElementById('shiftLedgerList'),
popoverDot: document.getElementById('popoverDot'),
popoverStatusText: document.getElementById('popoverStatusText'),
serverRoleBadge: document.getElementById('serverRoleBadge'),
popoverTimerText: document.getElementById('popoverTimerText'),
btnCopyDeviceId: document.getElementById('btnCopyDeviceId'),
settingsShiftSummaryText: document.getElementById('settingsShiftSummaryText'),
btnOpenShiftFromSettings: document.getElementById('btnOpenShiftFromSettings'),
inputLicenseKey: document.getElementById('inputLicenseKey'),
btnConnectLiveKey: document.getElementById('btnConnectLiveKey'),
switchSound: document.getElementById('switchSound'),
switchVibration: document.getElementById('switchVibration'),
switchNightMode: document.getElementById('switchNightMode'),
switchKeepCamera: document.getElementById('switchKeepCamera'),
switchAutoSubmitScan: document.getElementById('switchAutoSubmitScan'),
switchAutoTorch: document.getElementById('switchAutoTorch'),
switchTrimLeadingZero: document.getElementById('switchTrimLeadingZero'),
selectCameraFacing: document.getElementById('selectCameraFacing'),
selectDefaultZoom: document.getElementById('selectDefaultZoom'),
selectScanCooldown: document.getElementById('selectScanCooldown'),
selectTrimSuffix: document.getElementById('selectTrimSuffix'),
selectScannerFormatProfile: document.getElementById('selectScannerFormatProfile'),
selectScannerResProfile: document.getElementById('selectScannerResProfile'),
switchScannerFast1d: document.getElementById('switchScannerFast1d'),
switchScannerAutoZoom: document.getElementById('switchScannerAutoZoom'),
switchScannerTimingLogs: document.getElementById('switchScannerTimingLogs'),
inputCustomWebhook: document.getElementById('inputCustomWebhook'),
logsCountBadge: document.getElementById('logsCountBadge'),
btnCopyLogs: document.getElementById('btnCopyLogs'),
btnClearLogs: document.getElementById('btnClearLogs'),
logsView: document.getElementById('logsView'),
customReasonOverlay: document.getElementById('customReasonOverlay'),
reasonSheetDot: document.getElementById('reasonSheetDot'),
reasonSheetTitle: document.getElementById('reasonSheetTitle'),
btnCloseReasonSheet: document.getElementById('btnCloseReasonSheet'),
reasonPrimaryList: document.getElementById('reasonPrimaryList'),
btnExpandMoreReasons: document.getElementById('btnExpandMoreReasons'),
lblExpandMoreReasons: document.getElementById('lblExpandMoreReasons'),
iconExpandChevron: document.getElementById('iconExpandChevron'),
reasonExpandedList: document.getElementById('reasonExpandedList'),
confirmModalOverlay: document.getElementById('confirmModalOverlay'),
modalBadgeIcon: document.getElementById('modalBadgeIcon'),
modalTitle: document.getElementById('modalTitle'),
modalProductSub: document.getElementById('modalProductSub'),
modalDeltaPill: document.getElementById('modalDeltaPill'),
modalBeforeQty: document.getElementById('modalBeforeQty'),
modalAfterQty: document.getElementById('modalAfterQty'),
modalTotalEgp: document.getElementById('modalTotalEgp'),
btnModalReasonTrigger: document.getElementById('btnModalReasonTrigger'),
lblModalSelectedReason: document.getElementById('lblModalSelectedReason'),
modalNoteInput: document.getElementById('modalNoteInput'),
btnModalCancel: document.getElementById('btnModalCancel'),
btnModalConfirm: document.getElementById('btnModalConfirm'),
fullInfoModalOverlay: document.getElementById('fullInfoModalOverlay'),
fullInfoSubtitle: document.getElementById('fullInfoSubtitle'),
btnCloseFullInfo: document.getElementById('btnCloseFullInfo'),
fullInfoBody: document.getElementById('fullInfoBody'),
imageZoomModal: document.getElementById('imageZoomModal'),
zoomModalTitle: document.getElementById('zoomModalTitle'),
zoomModalSku: document.getElementById('zoomModalSku'),
btnCloseImageZoom: document.getElementById('btnCloseImageZoom'),
zoomViewport: document.getElementById('zoomViewport'),
zoomModalImg: document.getElementById('zoomModalImg'),
btnResetZoomPan: document.getElementById('btnResetZoomPan'),
csvShareModalOverlay: document.getElementById('csvShareModalOverlay'),
csvModalFileName: document.getElementById('csvModalFileName'),
btnCloseCsvModal: document.getElementById('btnCloseCsvModal'),
csvSaveLocationNotice: document.getElementById('csvSaveLocationNotice'),
btnNativeShareCsv: document.getElementById('btnNativeShareCsv'),
btnWhatsAppShareShift: document.getElementById('btnWhatsAppShareShift'),
btnCopyCsvRaw: document.getElementById('btnCopyCsvRaw'),
toastBox: document.getElementById('toastBox'),
toastMessage: document.getElementById('toastMessage')
};
function on(node, evt, fn, opts) {
if (node && typeof node.addEventListener === 'function') {
node.addEventListener(evt, fn, opts || false);
}
}
function addLog(tag, message, detailObj) {
const ts = new Date().toTimeString().slice(0, 8);
let detailStr = '';
if (detailObj !== undefined && detailObj !== null) {
try {
detailStr = typeof detailObj === 'string' ? detailObj : JSON.stringify(detailObj);
} catch (e) {
detailStr = String(detailObj);
}
}
state.diagnosticLogs.unshift({
ts,
tag,
message,
detail: redactSensitiveSecrets(detailStr).slice(0, 360)
});
if (state.diagnosticLogs.length > 150) {
state.diagnosticLogs.length = 150;
}
if (el.logsCountBadge) {
el.logsCountBadge.textContent = String(state.diagnosticLogs.length);
if (state.activeNav === 'SETTINGS') renderLogsView();
}
}
window.addEventListener('error', (e) => {
addLog('ERROR', e.message || 'Runtime exception', `${e.filename || ''}:${e.lineno || 0}`);
});
window.__onNativeCameraPermissionResult = function (granted) {
if (granted && !state.cameraOpen && !el.cameraDrawer.classList.contains('hidden')) {
toggleCamera();
} else if (!granted && state.cameraOpen) {
stopCamera();
showToast('Camera permission required', 'var(--ui-remove)');
}
};
window.addEventListener('unhandledrejection', (e) => {
addLog('ERROR', 'Unhandled promise rejection', String(e.reason || ''));
});
function getDeviceId() {
try {
if (window.SmouhaNative && typeof window.SmouhaNative.getDeviceId === 'function') {
return window.SmouhaNative.getDeviceId();
}
} catch (e) {}
try {
let savedId = localStorage.getItem('smouha_mob_dev_id');
if (!savedId) {
const rnd = () => Math.floor(0x1000 + Math.random() * 0xEFFF).toString(16).toUpperCase();
savedId = `SMP-MOB-${rnd()}-${rnd()}`;
localStorage.setItem('smouha_mob_dev_id', savedId);
}
return savedId;
} catch (e) {
return 'SMP-MOB-0001-A001';
}
}
function loadPrefsFromStorage() {
try {
const raw = localStorage.getItem(PREFS_STORAGE_KEY) || localStorage.getItem('smouha_stock_prefs_v53');
if (raw) {
const p = JSON.parse(raw);
if (typeof p.soundEnabled === 'boolean') state.soundEnabled = p.soundEnabled;
if (typeof p.vibrationEnabled === 'boolean') state.vibrationEnabled = p.vibrationEnabled;
if (typeof p.keepCameraOpen === 'boolean') state.keepCameraOpen = p.keepCameraOpen;
if (typeof p.autoSubmitScan === 'boolean') state.autoSubmitScan = p.autoSubmitScan;
if (typeof p.autoTorch === 'boolean') state.autoTorch = p.autoTorch;
if (p.scannerFormatProfile === 'UNIVERSAL' || p.scannerFormatProfile === 'PRODUCT') state.scannerFormatProfile = p.scannerFormatProfile;
if (p.scannerResolutionProfile === 'LONG_RANGE' || p.scannerResolutionProfile === 'FAST') state.scannerResolutionProfile = p.scannerResolutionProfile;
if (typeof p.scannerAutoZoom === 'boolean') state.scannerAutoZoom = p.scannerAutoZoom;
if (typeof p.scannerFast1d === 'boolean') state.scannerFast1d = p.scannerFast1d;
if (typeof p.scannerTimingLogs === 'boolean') state.scannerTimingLogs = p.scannerTimingLogs;
if (typeof p.trimLeadingZero === 'boolean') state.trimLeadingZero = p.trimLeadingZero;
if (Number.isFinite(Number(p.trimSuffixChars))) state.trimSuffixChars = Number(p.trimSuffixChars);
if (p.cameraFacing === 'user' || p.cameraFacing === 'environment') state.cameraFacing = p.cameraFacing;
if (Number.isFinite(Number(p.defaultCameraZoom))) state.defaultCameraZoom = Number(p.defaultCameraZoom);
if (Number.isFinite(Number(p.scanCooldownMs))) state.scanCooldownMs = Number(p.scanCooldownMs);
if (typeof p.customWebhookUrl === 'string') state.customWebhookUrl = p.customWebhookUrl;
if (p.theme === 'graphite' || p.theme === 'stone') state.theme = p.theme;
}
} catch (e) {}
document.documentElement.setAttribute('data-theme', state.theme);
syncPreferenceSwitchesUI();
}
function savePrefsToStorage() {
try {
localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({
soundEnabled: state.soundEnabled,
vibrationEnabled: state.vibrationEnabled,
keepCameraOpen: state.keepCameraOpen,
autoSubmitScan: state.autoSubmitScan,
autoTorch: state.autoTorch,
scannerFormatProfile: state.scannerFormatProfile,
scannerResolutionProfile: state.scannerResolutionProfile,
scannerAutoZoom: state.scannerAutoZoom,
scannerFast1d: state.scannerFast1d,
scannerTimingLogs: state.scannerTimingLogs,
trimLeadingZero: state.trimLeadingZero,
trimSuffixChars: state.trimSuffixChars,
cameraFacing: state.cameraFacing,
defaultCameraZoom: state.defaultCameraZoom,
scanCooldownMs: state.scanCooldownMs,
customWebhookUrl: state.customWebhookUrl,
theme: state.theme
}));
} catch (e) {}
}
function syncPreferenceSwitchesUI() {
const setSw = (btn, onFlag) => {
if (!btn) return;
btn.classList.toggle('on', onFlag);
btn.setAttribute('aria-checked', onFlag ? 'true' : 'false');
btn.style.background = onFlag ? 'var(--ui-primary)' : 'var(--ui-border-strong)';
};
setSw(el.switchSound, state.soundEnabled);
setSw(el.switchVibration, state.vibrationEnabled);
setSw(el.switchNightMode, state.theme === 'graphite');
setSw(el.switchKeepCamera, state.keepCameraOpen);
setSw(el.switchAutoSubmitScan, state.autoSubmitScan);
setSw(el.switchAutoTorch, state.autoTorch);
setSw(el.switchScannerFast1d, state.scannerFast1d);
setSw(el.switchScannerAutoZoom, state.scannerAutoZoom);
setSw(el.switchScannerTimingLogs, state.scannerTimingLogs);
if (el.selectScannerFormatProfile) el.selectScannerFormatProfile.value = state.scannerFormatProfile;
if (el.selectScannerResProfile) el.selectScannerResProfile.value = state.scannerResolutionProfile;
setSw(el.switchTrimLeadingZero, state.trimLeadingZero);
if (el.selectCameraFacing) el.selectCameraFacing.value = state.cameraFacing;
if (el.selectDefaultZoom) el.selectDefaultZoom.value = String(state.defaultCameraZoom);
if (el.selectScanCooldown) el.selectScanCooldown.value = String(state.scanCooldownMs);
if (el.selectTrimSuffix) el.selectTrimSuffix.value = String(state.trimSuffixChars);
if (el.inputCustomWebhook) el.inputCustomWebhook.value = state.customWebhookUrl || '';
}
function loadRecentFromStorage() {
try {
const raw = localStorage.getItem(RECENT_STORAGE_KEY) || localStorage.getItem('smouha_stock_recent_v53') || localStorage.getItem('smouha_stock_recent_v52');
if (raw) {
const parsed = JSON.parse(raw);
if (Array.isArray(parsed)) {
state.recentItems = parsed.slice(0, MAX_RECENT_ITEMS).map((item) => ({
...item,
price: formatPrice(item.price)
}));
}
}
} catch (e) {}
}
function saveProductToRecent(prod) {
if (!prod || !prod.sku) return;
const snapshot = {
id: prod.id,
sku: prod.sku,
barcode: prod.barcode,
barcodes: prod.barcodes || [prod.barcode],
name: prod.name,
nameAr: prod.nameAr || '',
onHand: prod.onHand,
reserved: prod.reserved || 0,
price: formatPrice(prod.price),
location: prod.location,
expiry: prod.expiry,
rawExpiryIso: prod.rawExpiryIso || null,
image: prod.image || '',
active: prod.active !== false,
openedAt: new Date().toTimeString().slice(0, 5)
};
state.recentItems = state.recentItems.filter((item) => item.sku !== prod.sku);
state.recentItems.unshift(snapshot);
if (state.recentItems.length > MAX_RECENT_ITEMS) {
state.recentItems.length = MAX_RECENT_ITEMS;
}
try {
localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(state.recentItems));
} catch (e) {}
if (el.recentCountBadge) el.recentCountBadge.textContent = String(state.recentItems.length);
}
function loadShiftsFromStorage() {
try {
const rawList = localStorage.getItem(SHIFTS_LIST_STORAGE_KEY);
if (rawList) {
const parsed = JSON.parse(rawList);
if (Array.isArray(parsed) && parsed.length > 0) {
state.shifts = parsed.slice(0, MAX_SAVED_SHIFTS);
state.activeShiftIndex = 0;
}
} else {
const legacyRaw = localStorage.getItem('smouha_stock_shift_v53') || localStorage.getItem('smouha_stock_shift_v52');
if (legacyRaw) {
const legacyShift = JSON.parse(legacyRaw);
if (legacyShift && Array.isArray(legacyShift.entries)) {
if (!legacyShift.title) legacyShift.title = 'Shift #1';
state.shifts = [legacyShift];
state.activeShiftIndex = 0;
}
}
}
} catch (e) {}
if (!Array.isArray(state.shifts) || state.shifts.length === 0) {
state.shifts = [createFreshShiftObject(1)];
state.activeShiftIndex = 0;
}
const active = getActiveShift();
if (el.shiftTitleInput) el.shiftTitleInput.value = active.title || '';
updateShiftBadgesUI();
}
function saveShiftsToStorage() {
if (state.shifts.length > MAX_SAVED_SHIFTS) {
state.shifts = state.shifts.slice(0, MAX_SAVED_SHIFTS);
}
try {
localStorage.setItem(SHIFTS_LIST_STORAGE_KEY, JSON.stringify(state.shifts));
} catch (e) {}
updateShiftBadgesUI();
}
function recordShiftOperation(prod, delta, reasonCode, noteText, beforeQty, afterQty, shelfLoc) {
state.activeShiftIndex = 0;
const activeShift = getActiveShift();
const unitPrice = Number(formatPrice(prod.price)) || 0;
const absUnits = Math.abs(delta);
const lineValueEgp = Number(formatPrice(absUnits * unitPrice));
const entry = {
id: 'OP-' + Date.now(),
ts: new Date().toTimeString().slice(0, 8),
sku: String(prod.sku),
name: prod.name,
shelf: shelfLoc || prod.location || '—',
delta: delta,
type: delta > 0 ? 'INCREASE' : 'DECREASE',
unitPrice: unitPrice,
lineValueEgp: lineValueEgp,
reasonCode: reasonCode,
reasonLabel: getReasonLabel(delta > 0 ? 'INCREASE' : 'DECREASE', reasonCode),
note: noteText || '',
beforeQty: beforeQty,
afterQty: afterQty
};
activeShift.entries.unshift(entry);
saveShiftsToStorage();
if (state.activeNav === 'SHIFT') renderShiftView();
}
function updateShiftBadgesUI() {
const active = getActiveShift();
const count = active.entries.length;
if (el.shiftCountBadge) el.shiftCountBadge.textContent = String(count);
if (el.shiftSavedCountBadge) el.shiftSavedCountBadge.textContent = `${state.shifts.length} / ${MAX_SAVED_SHIFTS}`;
if (el.settingsShiftSummaryText) {
el.settingsShiftSummaryText.textContent = `${active.title || 'Shift #1'} · ${count} operations (${state.shifts.length}/${MAX_SAVED_SHIFTS} saved)`;
}
}
function triggerStockEditVibration(mode) {
if (!state.vibrationEnabled) return;
const pat = mode === 'INCREASE' ? [25, 35, 35] : [45, 40, 55];
try {
if (window.SmouhaNative && typeof window.SmouhaNative.vibrate === 'function') {
window.SmouhaNative.vibrate(JSON.stringify(pat));
} else if (navigator.vibrate) {
navigator.vibrate(pat);
}
} catch (e) {}
}
let audioCtx = null;
function getAudioContext() {
if (!audioCtx) {
const Ctx = window.AudioContext || window.webkitAudioContext;
if (Ctx) audioCtx = new Ctx();
}
if (audioCtx && audioCtx.state === 'suspended') {
audioCtx.resume().catch(() => {});
}
return audioCtx;
}
function playSoundOnly(type) {
if (!state.soundEnabled) return;
const ctx = getAudioContext();
if (!ctx) return;
const now = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
if (type === 'scan') {
osc.type = 'sine';
osc.frequency.setValueAtTime(1900, now);
osc.frequency.setValueAtTime(2500, now + 0.03);
gain.gain.setValueAtTime(0.13, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.085);
} else if (type === 'add') {
osc.type = 'triangle';
osc.frequency.setValueAtTime(587.33, now);
osc.frequency.setValueAtTime(880.0, now + 0.055);
gain.gain.setValueAtTime(0.17, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.16);
} else if (type === 'remove') {
osc.type = 'sine';
osc.frequency.setValueAtTime(523.25, now);
osc.frequency.setValueAtTime(369.99, now + 0.06);
gain.gain.setValueAtTime(0.17, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.17);
}
}
let toastTimer = null;
function showToast(msg, bgOverride) {
if (!el.toastMessage || !el.toastBox) return;
el.toastMessage.textContent = msg;
el.toastBox.style.background = bgOverride || 'var(--ui-primary)';
el.toastBox.style.opacity = '1';
if (toastTimer) clearTimeout(toastTimer);
toastTimer = setTimeout(() => {
el.toastBox.style.opacity = '0';
}, 2200);
}
function formatHMS(totalSec) {
const s = Math.max(0, totalSec);
const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
const secs = String(s % 60).padStart(2, '0');
return `${hrs}:${mins}:${secs}`;
}
function copyText(value, label) {
if (!value || value === '—') return;
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(value).then(() => showToast(`Copied ${label}`)).catch(() => fallbackCopy(value, label));
} else {
fallbackCopy(value, label);
}
}
function fallbackCopy(value, label) {
const ta = document.createElement('textarea');
ta.value = value;
document.body.appendChild(ta);
ta.select();
try { document.execCommand('copy'); } catch (e) {}
document.body.removeChild(ta);
showToast(`Copied ${label}`);
}
function switchBottomNav(targetNav) {
state.activeNav = targetNav;
el.mainViewScanner.classList.toggle('hidden', targetNav !== 'SCANNER');
el.mainViewRecent.classList.toggle('hidden', targetNav !== 'RECENT');
el.mainViewShift.classList.toggle('hidden', targetNav !== 'SHIFT');
el.mainViewSettings.classList.toggle('hidden', targetNav !== 'SETTINGS');
el.navBtnScanner.classList.toggle('active', targetNav === 'SCANNER');
el.navBtnRecent.classList.toggle('active', targetNav === 'RECENT');
el.navBtnShift.classList.toggle('active', targetNav === 'SHIFT');
el.navBtnSettings.classList.toggle('active', targetNav === 'SETTINGS');
if (targetNav !== 'SCANNER' && state.cameraOpen) {
stopCamera();
}
if (targetNav === 'RECENT') renderRecentView();
if (targetNav === 'SHIFT') renderShiftView();
if (targetNav === 'SETTINGS') {
updateShiftBadgesUI();
renderLogsView();
}
}
function updateLicenseHeaderUI() {
const devId = getDeviceId();
if (el.btnCopyDeviceId) el.btnCopyDeviceId.textContent = devId;
if (el.btnGateCopyDeviceId) el.btnGateCopyDeviceId.textContent = devId;
if (state.licenseActive) {
el.licenseDot.style.background = 'var(--ui-add)';
el.popoverDot.style.background = 'var(--ui-add)';
el.licenseStatusLabel.textContent = 'Active';
el.popoverStatusText.textContent = 'Key Active';
el.licenseGateOverlay.classList.add('hidden');
el.licenseGateOverlay.classList.remove('flex');
} else {
el.licenseDot.style.background = '#F59E0B';
el.popoverDot.style.background = '#F59E0B';
el.licenseStatusLabel.textContent = 'Locked';
el.popoverStatusText.textContent = 'Key Required';
el.licenseGateOverlay.classList.remove('hidden');
el.licenseGateOverlay.classList.add('flex');
}
el.serverRoleBadge.textContent = state.role === 'VIEW_ONLY' ? 'View Only' : 'Full Edit';
const hdrBadge = document.getElementById('headerBranchBadge');
if (hdrBadge) {
const bMeta = getBranchMeta(state.warehouseId);
if (bMeta) {
hdrBadge.textContent = bMeta.code;
hdrBadge.title = bMeta.name;
hdrBadge.style.background = 'var(--ui-primary-soft)';
hdrBadge.style.color = 'var(--ui-primary)';
} else {
hdrBadge.textContent = 'WH ?';
hdrBadge.title = state.warehouseId || 'Unknown Warehouse';
hdrBadge.style.background = 'rgba(245, 158, 11, 0.16)';
hdrBadge.style.color = '#B45309';
}
}
}
function lockAppToLicenseGate(errorMessage) {
if (window.SmouhaNative && typeof window.SmouhaNative.wipeRamToken === 'function') {
window.SmouhaNative.wipeRamToken();
}
state.licenseActive = false;
state.remainingSeconds = 0;
stopCamera();
closeConfirmModal();
closeCustomReasonSheet();
closeFullInfoModal();
closeImageZoomModal();
if (el.gateLicenseInput) {
el.gateLicenseInput.value = state.licenseKey || readSecureLicenseKey() || '';
}
if (errorMessage) {
el.gateErrorText.textContent = errorMessage;
el.gateErrorBox.classList.remove('hidden');
} else {
el.gateErrorBox.classList.add('hidden');
}
updateLicenseHeaderUI();
}
async function verifyWithUnifiedGateway(rawKey, isPing) {
const cleanKey = String(rawKey || '').trim();
if (!cleanKey) {
lockAppToLicenseGate('Please enter a valid SmouhaMob license key.');
return false;
}
state.licenseKey = cleanKey;
if (el.inputLicenseKey) el.inputLicenseKey.value = cleanKey;
if (el.gateLicenseInput) el.gateLicenseInput.value = cleanKey;
const devId = getDeviceId();
const endpoint = isPing ? '/api/mobile/ping' : '/api/mobile/verify';
try {
if (!isPing) addLog('AUTH', `POST ${endpoint}`, { key: maskLicenseKey(cleanKey), deviceId: devId });
const res = await fetch(SMOUHA_GATEWAY_URL + endpoint, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
deviceId: devId,
deviceLabel: 'Smouha Stock Mobile',
licenseKey: cleanKey,
version: '5.17.0'
})
});
const data = await res.json().catch(() => ({}));
if (!res.ok || !data.ok || data.killNow) {
const msg = data.message || 'This license key has been deactivated or rejected by the administrator.';
addLog('ERROR', `${endpoint} rejected (${res.status})`, { code: data.code || data.status, msg });
lockAppToLicenseGate(msg);
return false;
}
state.licenseActive = true;
state.role = data.role === 'VIEW_ONLY' ? 'VIEW_ONLY' : 'FULL';
if (data.dmart && data.dmart.token) {
const incomingWh = String(data.dmart.warehouseId || '').trim();
const pinnedWh = getPinnedWarehouseId();
const incomingMeta = getBranchMeta(incomingWh);
const mismatchEl = document.getElementById('branchMismatchBanner');
const mismatchTxt = document.getElementById('branchMismatchText');
if (pinnedWh && incomingWh && pinnedWh.toLowerCase() !== incomingWh.toLowerCase()) {
if (window.SmouhaNative && typeof window.SmouhaNative.wipeRamToken === 'function') {
window.SmouhaNative.wipeRamToken();
}
state.remainingSeconds = 0;
if (mismatchEl && mismatchTxt) {
const expMeta = getBranchMeta(pinnedWh);
mismatchTxt.textContent = `Branch lock blocked token for ${incomingMeta ? incomingMeta.name : incomingWh.slice(0, 8)} (expected ${expMeta ? expMeta.name : pinnedWh.slice(0, 8)}).`;
mismatchEl.classList.remove('hidden');
}
addLog('ERROR', 'Branch mismatch blocked DMart token', { expectedWh: pinnedWh, receivedWh: incomingWh });
} else {
if (!pinnedWh && incomingMeta) {
setPinnedWarehouseId(incomingWh);
}
state.warehouseId = incomingWh || state.warehouseId;
state.remainingSeconds = Number(data.dmart.secondsLeft) || 3600;
if (mismatchEl && mismatchTxt) {
if (!incomingMeta) {
mismatchTxt.textContent = `Warning: unregistered warehouse ${incomingWh.slice(0, 12)}... active.`;
mismatchEl.classList.remove('hidden');
} else {
mismatchEl.classList.add('hidden');
}
}
const cleanDmartToken = String(data.dmart.token || '').trim().replace(/^(?:Bearer\s+)+/i, '').trim();
if (cleanDmartToken && !/\s/.test(cleanDmartToken) && window.SmouhaNative && typeof window.SmouhaNative.setRamToken === 'function') {
window.SmouhaNative.setRamToken(cleanDmartToken, state.warehouseId);
}
if (!isPing) {
addLog('AUTH', 'DMart RAM token hydrated', {
branch: incomingMeta ? incomingMeta.name : 'Unknown',
warehouseId: state.warehouseId,
ttlSec: state.remainingSeconds,
role: state.role
});
}
}
} else if (!isPing) {
state.remainingSeconds = Number(data.secondsLeft) || 3600;
addLog('WARN', 'Key approved, awaiting DMart token sync from Extension', { status: data.status || 'waiting_token' });
}
el.gateErrorBox.classList.add('hidden');
updateLicenseHeaderUI();
renderAdjustmentControls();
return true;
} catch (err) {
const errStr = String(err && err.message ? err.message : err);
addLog('ERROR', `${endpoint} network failure`, errStr);
if (!isPing && !state.licenseActive) {
lockAppToLicenseGate('Network error connecting to license server. Check your internet connection and try again.');
}
return false;
}
}
async function executeLiveDmartCall(method, path, bodyObj) {
const t0 = performance.now();
if (!state.licenseActive) {
lockAppToLicenseGate('Your session is locked. Activate your SmouhaMob license key to continue.');
return { ok: false, status: 401, error: 'NO_ACTIVE_KEY' };
}
if (window.SmouhaNative && typeof window.SmouhaNative.dmartRequest === 'function') {
try {
if (typeof window.SmouhaNative.hasRamToken === 'function' && !window.SmouhaNative.hasRamToken()) {
await verifyWithUnifiedGateway(state.licenseKey, true);
}
const rawRes = window.SmouhaNative.dmartRequest(
method,
path,
bodyObj ? JSON.stringify(bodyObj) : ''
);
const latencyMs = Math.max(1, Math.round(performance.now() - t0));
const env = JSON.parse(rawRes);
if (env.ok) {
let parsed = null;
try { parsed = env.data ? JSON.parse(env.data) : null; } catch (e) {}
addLog(`DMART-${method}`, `Direct ${env.status} (${latencyMs}ms) ${path.slice(0, 72)}`, '');
return { ok: true, status: env.status, data: parsed, latencyMs };
}
addLog('WARN', `Native direct ${env.status} on ${path.slice(0, 48)}`, env.error || env.data);
} catch (nativeErr) {
addLog('WARN', 'Native bridge exception, trying Cloud Proxy', String(nativeErr));
}
}
try {
const proxyRes = await fetch(SMOUHA_GATEWAY_URL + '/api/dmart/proxy', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
deviceId: getDeviceId(),
licenseKey: state.licenseKey,
method,
path,
payload: bodyObj || null
})
});
const latencyMs = Math.max(1, Math.round(performance.now() - t0));
const env = await proxyRes.json().catch(() => ({}));
if (proxyRes.status === 403 || env.killNow) {
lockAppToLicenseGate(env.error || 'This license key has been deactivated by the administrator.');
return { ok: false, status: 403, error: env.error };
}
if (!env.ok) {
addLog('ERROR', `DMart ${method} failed (${env.status || proxyRes.status})`, env.error || env.data);
return { ok: false, status: env.status || proxyRes.status, error: env.error || env.data, latencyMs };
}
let parsed = null;
try { parsed = env.data ? JSON.parse(env.data) : null; } catch (e) {}
addLog(`DMART-${method}`, `Proxy ${env.status} (${latencyMs}ms) ${path.slice(0, 72)}`, '');
return { ok: true, status: env.status, data: parsed, latencyMs };
} catch (proxyErr) {
addLog('ERROR', `DMart ${method} network error`, String(proxyErr));
return { ok: false, status: 0, error: String(proxyErr) };
}
}
function extractBarcodes(p) {
if (!p) return [];
const out = [];
const push = (v) => { const s = String(v || '').trim(); if (s && !out.includes(s)) out.push(s); };
push(p.barcode);
push(p.bar_code);
push(p.ean);
if (Array.isArray(p.barcodes)) p.barcodes.forEach(push);
if (Array.isArray(p.barcode_list)) p.barcode_list.forEach(push);
return out;
}
function extractEnglishName(rawDetail, matchedListRow, fallbackSku) {
const candidates = [
g(rawDetail, 'name_translated', 'en-EG'),
g(rawDetail, 'name_translated', 'en'),
g(rawDetail, 'name_en'),
g(matchedListRow, 'name_translated', 'en-EG'),
g(matchedListRow, 'name_translated', 'en'),
g(matchedListRow, 'name_en'),
g(rawDetail, 'name'),
g(matchedListRow, 'name')
];
for (const c of candidates) {
const s = String(c || '').trim();
if (s && !/[\u0600-\u06FF]/.test(s)) return s;
}
for (const c of candidates) {
const s = String(c || '').trim();
if (s) {
const stripped = s.replace(/[\u0600-\u06FF]+/g, '').replace(/\s{2,}/g, ' ').trim();
if (stripped.length >= 3) return stripped;
}
}
return `SKU ${fallbackSku || ''}`.trim();
}
function extractArabicName(rawDetail, matchedListRow) {
return String(
g(rawDetail, 'name_translated', 'ar-EG') ||
g(rawDetail, 'name_translated', 'ar') ||
g(matchedListRow, 'name_translated', 'ar-EG') ||
g(matchedListRow, 'name_translated', 'ar') ||
''
).trim();
}
function extractPrice(p) {
if (!p || typeof p !== 'object') return 0;
let rawVal = 0;
if (p.vendor_price && typeof p.vendor_price === 'object') {
const activeBMeta = getBranchMeta(state.warehouseId);
const prefVendor = (activeBMeta && activeBMeta.pepperVendorId) || '783758';
if (p.vendor_price[prefVendor] != null) rawVal = Number(p.vendor_price[prefVendor]) || 0;
else if (p.vendor_price['783758'] != null) rawVal = Number(p.vendor_price['783758']) || 0;
else {
const vals = Object.values(p.vendor_price);
if (vals.length > 0 && vals[0] != null) rawVal = Number(vals[0]) || 0;
}
} else if (Array.isArray(p.vendors) && p.vendors.length > 0 && p.vendors[0].price != null) {
rawVal = Number(p.vendors[0].price) || 0;
} else {
rawVal = Number(nn(p.selling_price, p.price, p.unit_price, 0)) || 0;
}
return Number(formatPrice(rawVal)) || 0;
}
function extractImageUrl(rawDetail, matchedListRow, fallbackImg) {
const pick = (obj) => {
if (!obj || typeof obj !== 'object') return '';
if (typeof obj.image === 'string' && obj.image.trim()) return obj.image.trim();
if (obj.image && typeof obj.image === 'object') {
const nested = obj.image.url || obj.image.src || obj.image.original || obj.image.large || obj.image.medium || obj.image.thumbnail;
if (typeof nested === 'string' && nested.trim()) return nested.trim();
}
const flatKeys = [
obj.image_url, obj.imageUrl, obj.img_url, obj.imgUrl,
obj.thumbnail, obj.thumb_url, obj.thumbUrl, obj.picture, obj.photo
];
for (let i = 0; i < flatKeys.length; i++) {
if (typeof flatKeys[i] === 'string' && flatKeys[i].trim()) return flatKeys[i].trim();
}
const arrList = [obj.images, obj.image_urls, obj.imageUrls, obj.media];
for (let a = 0; a < arrList.length; a++) {
const arr = arrList[a];
if (Array.isArray(arr) && arr.length > 0) {
for (let j = 0; j < arr.length; j++) {
const it = arr[j];
if (typeof it === 'string' && it.trim()) return it.trim();
if (it && typeof it === 'object') {
const u = it.url || it.src || it.image_url || it.imageUrl;
if (typeof u === 'string' && u.trim()) return u.trim();
}
}
}
}
return '';
};
const url = pick(rawDetail) || pick(g(rawDetail, 'product')) || pick(matchedListRow) || String(fallbackImg || '').trim();
return sanitizeHttpsImageUrl(url);
}
function pickSafeLocations(prodDetail) {
const rows = g(prodDetail, 'locations_with_expiry_date') || g(prodDetail, 'locations') || g(prodDetail, 'stock_locations') || [];
if (!Array.isArray(rows)) return [];
return rows.filter((r) => {
const t = String(r.location_type || r.type || 'NORMAL').toUpperCase();
return !UNSAFE_LOCATION_TYPES.has(t);
});
}
function pickBestShelfLocation(prodDetail, mode, qty) {
let safe = pickSafeLocations(prodDetail);
if (!safe.length) {
const allRows = g(prodDetail, 'locations_with_expiry_date') || g(prodDetail, 'locations') || g(prodDetail, 'stock_locations') || [];
if (Array.isArray(allRows) && allRows.length > 0) {
safe = allRows;
} else {
const fallbackLoc = String(g(prodDetail, 'location') || g(state.currentProduct, 'location') || '').trim();
return {
location: (fallbackLoc && fallbackLoc !== '—') ? fallbackLoc : 'DEFAULT',
expiry: g(prodDetail, 'nearest_expiry') ? String(prodDetail.nearest_expiry).slice(0, 10) : 'N/A',
rawExpiryIso: g(prodDetail, 'nearest_expiry') || null,
qtyBefore: Number(nn(g(prodDetail, 'on_hand_quantity'), g(state.currentProduct, 'onHand'), 0)) || 0
};
}
}
if (state.selectedShelfLocation) {
const manualMatch = safe.find((r) => (r.location || r.location_code || r.code) === state.selectedShelfLocation);
if (manualMatch) {
return {
location: manualMatch.location || manualMatch.location_code || manualMatch.code,
expiry: manualMatch.expiry_date ? String(manualMatch.expiry_date).slice(0, 10) : 'N/A',
rawExpiryIso: manualMatch.expiry_date || null,
qtyBefore: Number(nn(manualMatch.qty, manualMatch.quantity, 0))
};
}
}
const usable = safe.filter((r) => {
if (mode !== 'DECREASE') return true;
return Number(nn(r.qty, r.quantity, 0)) >= qty;
});
const pool = usable.length ? usable : safe;
pool.sort((a, b) => Number(nn(b.qty, b.quantity, 0)) - Number(nn(a.qty, a.quantity, 0)));
const chosen = pool[0];
return {
location: chosen.location || chosen.location_code || chosen.code || 'DEFAULT',
expiry: chosen.expiry_date ? String(chosen.expiry_date).slice(0, 10) : 'N/A',
rawExpiryIso: chosen.expiry_date || null,
qtyBefore: Number(nn(chosen.qty, chosen.quantity, 0))
};
}
function mapMovementRow(m, fallbackBalance) {
const meta = m.metadata || {};
let ref = 'DMart';
if (meta.platform_order_id) ref = `Order #${meta.platform_order_id}`;
else if (meta.reason) ref = getReasonLabel(meta.type || 'DECREASE', meta.reason);
else if (meta.po_reference) ref = `PO ${meta.po_reference}`;
const actor = meta.email || meta.owner || '';
const noteText = meta.notes ? `${actor ? actor + ' · ' : ''}${meta.notes}` : actor;
const tsStr = m.timestamp ? String(m.timestamp).replace('T', ' ').slice(0, 16) : '';
return {
id: m.id || '',
type: m.event_type || 'Movement',
ref,
note: noteText,
delta: Number(nn(m.on_hand_qty_delta, m.reserved_qty_delta, 0)),
balance: Number(nn(m.on_hand_qty, fallbackBalance, 0)),
time: tsStr
};
}
function createTypeaheadRowButton(item, q) {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'w-full text-left px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors hover:opacity-95';
btn.style.background = 'var(--ui-surface-elevated)';
const thumbHtml = item.image
? `<img src="${escHtml(item.image)}" alt="" referrerpolicy="no-referrer" decoding="async" data-sku="${escHtml(item.sku)}" class="w-9 h-9 rounded-lg object-contain border shrink-0 p-0.5" style="background: var(--ui-surface-subtle); border-color: var(--ui-border);" data-hide-on-err="1" />`
: `<div class="w-9 h-9 rounded-lg flex items-center justify-center font-mono-num text-[10px] font-bold shrink-0" style="background: var(--ui-primary-soft); color: var(--ui-primary);">${escHtml(item.sku.slice(-4))}</div>`;
btn.innerHTML = `
<div class="flex items-center gap-2.5 min-w-0">
${thumbHtml}
<div class="min-w-0">
<div class="text-xs font-bold truncate" style="color: var(--ui-text);">${escHtml(item.name)}</div>
<div class="text-[10px] font-mono-num mt-0.5" style="color: var(--ui-text-muted);">SKU ${escHtml(item.sku)}${item.price ? ' · ' + formatPrice(item.price) + ' EGP' : ''}</div>
</div>
</div>
<div class="text-right shrink-0 font-mono-num">
<span class="px-2 py-0.5 rounded-md text-xs font-bold" style="background: var(--ui-primary-soft); color: var(--ui-primary);">${item.onHand}</span>
</div>
`;
btn.addEventListener('click', () => {
el.typeaheadDropdown.classList.add('hidden');
el.scanSearchInput.value = item.sku;
el.btnClearInput.classList.remove('hidden');
liveSearchDmartProduct(item.sku, item);
});
return btn;
}
async function runTypeaheadSearch(rawQuery) {
const q = String(rawQuery || '').trim();
if (q.length < 2 || !state.licenseActive) {
el.typeaheadDropdown.classList.add('hidden');
return;
}
const mySeq = ++state.typeaheadSeq;
const wh = state.warehouseId || 'd24a9f96-f6bc-43b0-af78-b7067f0c901c';
let candidates = [];
const opdUrl = `https://opd-live-me.deliveryhero.io/v2/entity/HF_EG/warehouse/${wh}/products/search`;
const opdRes = await executeLiveDmartCall('POST', opdUrl, {
sort: 'SORT_DEFAULT',
pagination: { pageNumber: 1, perPage: 50 },
query: q,
filter: {}
});
if (mySeq !== state.typeaheadSeq) return;
if (opdRes.ok && Array.isArray(g(opdRes.data, 'products'))) {
candidates = opdRes.data.products;
} else {
const bffPath = `/v2/entity/HF_EG/warehouse/${wh}/products?per_page=50&page=1&sort=PRODUCT_NAME_ASC&query=${encodeURIComponent(q)}`;
const bffRes = await executeLiveDmartCall('GET', bffPath, null);
if (mySeq !== state.typeaheadSeq) return;
candidates = g(bffRes.data, 'items') || g(bffRes.data, 'data') || [];
}
if (!Array.isArray(candidates) || candidates.length === 0) {
el.typeaheadDropdown.classList.add('hidden');
return;
}
const qLower = q.toLowerCase();
const scored = candidates.map((p) => {
const skuStr = String(p.sku || '').trim();
const nameEn = extractEnglishName(p, null, skuStr);
const nLower = nameEn.toLowerCase();
let rank = 10;
if (skuStr === q) rank = 120;
else if (nLower.startsWith(qLower)) rank = 100;
else if (nLower.includes(' ' + qLower) || skuStr.startsWith(q)) rank = 80;
else if (nLower.includes(qLower)) rank = 50;
return {
rank,
sku: skuStr,
name: nameEn,
nameAr: extractArabicName(p, null),
price: extractPrice(p),
onHand: Number(nn(p.on_hand_quantity, p.quantity, 0)) || 0,
image: extractImageUrl(p, null, '')
};
});
scored.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
const top10 = scored.slice(0, 10);
const extraResults = scored.slice(10);
el.typeaheadHeaderLabel.textContent = extraResults.length > 0
? `Top 10 of ${scored.length} matches for "${q}"`
: `Top ${top10.length} matches for "${q}"`;
el.typeaheadList.innerHTML = '';
top10.forEach((item) => {
el.typeaheadList.appendChild(createTypeaheadRowButton(item, q));
});
if (extraResults.length > 0) {
const expandBtn = document.createElement('button');
expandBtn.type = 'button';
expandBtn.className = 'w-full py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors';
expandBtn.style.background = 'var(--ui-primary-soft)';
expandBtn.style.color = 'var(--ui-primary)';
expandBtn.innerHTML = `
<span>Show remaining ${extraResults.length} results (${scored.length} total)</span>
<span>▾</span>
`;
expandBtn.addEventListener('click', (e) => {
e.stopPropagation();
expandBtn.remove();
extraResults.forEach((item) => {
el.typeaheadList.appendChild(createTypeaheadRowButton(item, q));
});
el.typeaheadHeaderLabel.textContent = `Showing all ${scored.length} matches for "${q}"`;
});
el.typeaheadList.appendChild(expandBtn);
}
el.typeaheadDropdown.classList.remove('hidden');
}
function setFetchingVisualState(isFetching, text, showSkeletonMetrics) {
state.isFetchingLiveProduct = Boolean(isFetching && showSkeletonMetrics);
if (text && el.liveSyncText) el.liveSyncText.textContent = text;
if (el.liveSyncBanner) el.liveSyncBanner.classList.toggle('hidden', !isFetching);
if (el.cardFetchProgressBar) el.cardFetchProgressBar.classList.toggle('hidden', !isFetching);
if (el.productCardSection) {
el.productCardSection.classList.toggle('is-fetching-product', Boolean(isFetching && !showSkeletonMetrics));
}
if (el.prodOnHandSkeleton && el.prodOnHand) {
el.prodOnHandSkeleton.classList.toggle('hidden', !state.isFetchingLiveProduct);
el.prodOnHand.classList.toggle('hidden', state.isFetchingLiveProduct);
}
if (el.prodPriceSkeleton && el.prodPrice) {
el.prodPriceSkeleton.classList.toggle('hidden', !state.isFetchingLiveProduct);
el.prodPrice.classList.toggle('hidden', state.isFetchingLiveProduct);
}
if (el.prodReservedSkeleton && el.prodReserved) {
el.prodReservedSkeleton.classList.toggle('hidden', !state.isFetchingLiveProduct);
el.prodReserved.classList.toggle('hidden', state.isFetchingLiveProduct);
}
}
function clearStaleProductImageForNewSku(skuLabel) {
el.prodImage.classList.add('opacity-0');
el.prodImage.setAttribute('data-target-url', '');
el.prodImageSkeleton.classList.remove('hidden');
el.prodImageSkeletonSku.textContent = skuLabel || '...';
}
function triggerProductRevealAnimation() {
if (!el.productCardSection) return;
el.productCardSection.classList.remove('product-reveal-anim');
void el.productCardSection.offsetWidth;
el.productCardSection.classList.add('product-reveal-anim');
}
async function liveSearchDmartProduct(rawQuery, optimisticSnapshot) {
const q = String(rawQuery || '').trim();
if (!q) return false;
const myLookupSeq = ++state.lookupSeq;
el.typeaheadDropdown.classList.add('hidden');
state.selectedShelfLocation = null;
const prevSku = state.currentProduct ? state.currentProduct.sku : '';
const prevImage = state.currentProduct ? state.currentProduct.image : '';
const cachedSnapshot = state.productCache.get(q) || optimisticSnapshot || null;
if (cachedSnapshot && cachedSnapshot.sku) {
const isSwitchingSku = prevSku !== cachedSnapshot.sku;
if (isSwitchingSku) {
clearStaleProductImageForNewSku(cachedSnapshot.sku);
}
state.currentProduct = {
id: cachedSnapshot.id || '',
sku: cachedSnapshot.sku,
barcode: cachedSnapshot.barcode || '—',
barcodes: cachedSnapshot.barcodes || [cachedSnapshot.barcode || '—'],
name: extractEnglishName(cachedSnapshot, null, cachedSnapshot.sku),
nameAr: cachedSnapshot.nameAr || '',
price: Number(formatPrice(cachedSnapshot.price)) || 0,
onHand: Number(cachedSnapshot.onHand) || 0,
reserved: Number(cachedSnapshot.reserved) || 0,
location: cachedSnapshot.location || '—',
expiry: cachedSnapshot.expiry || '—',
rawExpiryIso: cachedSnapshot.rawExpiryIso || null,
rawDetail: cachedSnapshot.rawDetail || null,
active: cachedSnapshot.active !== false,
image: cachedSnapshot.image || (prevSku === cachedSnapshot.sku ? prevImage : ''),
movements: cachedSnapshot.movements || (prevSku === cachedSnapshot.sku && state.currentProduct ? state.currentProduct.movements : []),
totalMovements: cachedSnapshot.totalMovements || 0,
nextMovementCursor: cachedSnapshot.nextMovementCursor || 0
};
renderAll();
} else {
state.currentProduct = null;
state.lastNotFoundQuery = '';
if (prevSku && prevSku !== q) {
clearStaleProductImageForNewSku(q);
}
renderAll();
}
setFetchingVisualState(true, `Syncing live stock for "${q}"...`, Boolean(cachedSnapshot && cachedSnapshot.sku));
const wh = state.warehouseId || 'd24a9f96-f6bc-43b0-af78-b7067f0c901c';
let rawDetail = null;
let matchedListRow = null;
if (/^\d{4,8}$/.test(q)) {
const directSkuPath = `/v2/entity/HF_EG/warehouse/${wh}/product/sku/${encodeURIComponent(q)}`;
const skuRes = await executeLiveDmartCall('GET', directSkuPath, null);
if (myLookupSeq !== state.lookupSeq) return false;
if (skuRes.ok && skuRes.data && (skuRes.data.id || skuRes.data.sku)) {
rawDetail = skuRes.data.product || skuRes.data.data || skuRes.data;
}
}
if (!rawDetail) {
const searchPath = `/v2/entity/HF_EG/warehouse/${wh}/products?per_page=20&page=1&sort=PRODUCT_NAME_ASC&query=${encodeURIComponent(q)}`;
const searchRes = await executeLiveDmartCall('GET', searchPath, null);
if (myLookupSeq !== state.lookupSeq) return false;
let items = searchRes.ok ? (g(searchRes.data, 'items') || g(searchRes.data, 'data') || []) : [];
if (!Array.isArray(items) || items.length === 0) {
const opdUrl = `https://opd-live-me.deliveryhero.io/v2/entity/HF_EG/warehouse/${wh}/products/search`;
const opdRes = await executeLiveDmartCall('POST', opdUrl, {
sort: 'SORT_DEFAULT',
pagination: { pageNumber: 1, perPage: 20 },
query: q,
filter: {}
});
if (myLookupSeq !== state.lookupSeq) return false;
if (opdRes.ok && Array.isArray(g(opdRes.data, 'products'))) {
items = opdRes.data.products;
}
}
if (!Array.isArray(items) || items.length === 0) {
state.currentProduct = null;
state.lastNotFoundQuery = q;
setFetchingVisualState(false);
renderAll();
addLog('SEARCH', `0 results for query "${q}"`, '');
showToast(`No product found for "${q}"`, 'var(--ui-remove)');
return false;
}
matchedListRow =
items.find((p) => String(p.sku || '') === q) ||
items.find((p) => extractBarcodes(p).includes(q)) ||
(q.length >= 6 ? items.find((p) => String(p.sku || '').endsWith(q) || extractBarcodes(p).some((b) => b.endsWith(q))) : null) ||
items[0];
const targetSku = matchedListRow.sku;
const targetId = matchedListRow.id || matchedListRow.productId;
if (targetSku) {
const directSkuPath = `/v2/entity/HF_EG/warehouse/${wh}/product/sku/${encodeURIComponent(targetSku)}`;
const skuRes = await executeLiveDmartCall('GET', directSkuPath, null);
if (myLookupSeq !== state.lookupSeq) return false;
if (skuRes.ok && skuRes.data) {
rawDetail = skuRes.data.product || skuRes.data.data || skuRes.data;
}
}
if (!rawDetail && targetId) {
const detailPath = `/v2/entity/HF_EG/warehouse/${wh}/product/${targetId}`;
const detailRes = await executeLiveDmartCall('GET', detailPath, null);
if (myLookupSeq !== state.lookupSeq) return false;
if (detailRes.ok && detailRes.data) {
rawDetail = detailRes.data.product || detailRes.data.data || detailRes.data;
}
}
if (!rawDetail) rawDetail = matchedListRow;
}
const productId = rawDetail.id || rawDetail.productId || g(matchedListRow, 'id') || '';
const safeLocs = pickSafeLocations(rawDetail);
const safeLocsSum = safeLocs.length > 0
? safeLocs.reduce((acc, r) => acc + (Number(nn(r.qty, r.quantity, r.available_quantity, r.stock, 0)) || 0), 0)
: 0;
const rawOnHandVal = Number(nn(rawDetail.on_hand_quantity, rawDetail.quantity, g(matchedListRow, 'on_hand_quantity'), 0)) || 0;
const totalSafeOnHand = safeLocsSum > 0 ? safeLocsSum : rawOnHandVal;
if (totalSafeOnHand === 0) {
const allLocs = g(rawDetail, 'locations_with_expiry_date') || g(rawDetail, 'locations') || [];
addLog('DIAG', 'Zero stock resolved', {
sku: String(rawDetail.sku || q),
wh: wh,
safeLocs: safeLocs.length,
allLocs: Array.isArray(allLocs) ? allLocs.length : 0,
rawOnHand: rawDetail.on_hand_quantity ?? null
});
}
const bestLoc = pickBestShelfLocation(rawDetail, 'DECREASE', 1);
const barcodes = extractBarcodes(rawDetail).concat(extractBarcodes(matchedListRow));
const uniqueBarcodes = [...new Set(barcodes)];
let mappedMovements = [];
let totalMovements = 0;
let nextMovementCursor = 0;
if (productId) {
const movPath = `/v1/entity/HF_EG/warehouse/${wh}/product/${productId}/recent-movements?before_timestamp=0&max_results=8&with_warehouse_name=true`;
const movRes = await executeLiveDmartCall('GET', movPath, null);
if (myLookupSeq !== state.lookupSeq) return false;
const movItems = (movRes.ok && Array.isArray(g(movRes.data, 'items'))) ? movRes.data.items : [];
mappedMovements = movItems.map((m) => mapMovementRow(m, totalSafeOnHand));
totalMovements = Number(nn(g(movRes.data, 'result_stats', 'total_results'), mappedMovements.length)) || mappedMovements.length;
nextMovementCursor = Number(g(movRes.data, 'result_stats', 'last_result_timestamp') || 0) || 0;
}
const resolvedSku = String(rawDetail.sku || g(matchedListRow, 'sku') || q);
const preservedFallbackImg = (prevSku === resolvedSku ? prevImage : '') || g(cachedSnapshot, 'image') || '';
const resolvedImg = extractImageUrl(rawDetail, matchedListRow, preservedFallbackImg);
if (prevSku !== resolvedSku && (!cachedSnapshot || cachedSnapshot.sku !== resolvedSku)) {
clearStaleProductImageForNewSku(resolvedSku);
}
state.currentProduct = {
id: productId,
sku: resolvedSku,
barcode: uniqueBarcodes[0] || '—',
barcodes: uniqueBarcodes,
name: extractEnglishName(rawDetail, matchedListRow, resolvedSku),
nameAr: extractArabicName(rawDetail, matchedListRow),
price: extractPrice(rawDetail) || extractPrice(matchedListRow),
onHand: totalSafeOnHand,
reserved: Number(nn(rawDetail.reserved_quantity, g(matchedListRow, 'reserved_quantity'), 0)) || 0,
location: bestLoc ? bestLoc.location : '—',
expiry: bestLoc ? bestLoc.expiry : (rawDetail.nearest_expiry ? String(rawDetail.nearest_expiry).slice(0, 10) : '—'),
rawExpiryIso: bestLoc ? bestLoc.rawExpiryIso : (rawDetail.nearest_expiry || null),
rawDetail: rawDetail,
active: rawDetail.is_active !== undefined ? Boolean(rawDetail.is_active) : true,
image: resolvedImg,
movements: mappedMovements,
totalMovements: totalMovements,
nextMovementCursor: nextMovementCursor
};
state.productCache.set(resolvedSku, { ...state.currentProduct });
setFetchingVisualState(false);
saveProductToRecent(state.currentProduct);
closeConfirmModal();
playSoundOnly('scan');
renderAll();
triggerProductRevealAnimation();
showToast(`SKU ${state.currentProduct.sku} (${state.currentProduct.onHand} On Hand)`);
return true;
}
async function loadOlderMovementsPage() {
const p = state.currentProduct;
if (!p || !p.id || !p.nextMovementCursor) return;
el.btnLoadOlderMovements.disabled = true;
el.btnLoadOlderMovements.textContent = 'Loading older history...';
const wh = state.warehouseId || 'd24a9f96-f6bc-43b0-af78-b7067f0c901c';
const movPath = `/v1/entity/HF_EG/warehouse/${wh}/product/${p.id}/recent-movements?before_timestamp=${p.nextMovementCursor}&max_results=8&with_warehouse_name=true`;
const movRes = await executeLiveDmartCall('GET', movPath, null);
el.btnLoadOlderMovements.disabled = false;
if (!movRes.ok || !Array.isArray(g(movRes.data, 'items')) || movRes.data.items.length === 0) {
p.nextMovementCursor = 0;
renderMovementsView();
showToast('Reached earliest recorded movement');
return;
}
const olderRows = movRes.data.items.map((m) => mapMovementRow(m, p.onHand));
const existingIds = new Set(p.movements.map((x) => x.id).filter(Boolean));
olderRows.forEach((r) => {
if (!r.id || !existingIds.has(r.id)) {
p.movements.push(r);
}
});
const nextTs = Number(g(movRes.data, 'result_stats', 'last_result_timestamp') || 0) || 0;
const remaining = Number(g(movRes.data, 'result_stats', 'total_results') || 0);
p.nextMovementCursor = (movRes.data.items.length >= 8 && nextTs && nextTs !== p.nextMovementCursor && remaining > 8) ? nextTs : 0;
renderMovementsView();
showToast(`Loaded ${olderRows.length} older movements`);
}
function openCustomReasonSheet(mode) {
state.reasonSheetMode = mode;
state.reasonSheetExpanded = false;
const isRemove = mode === 'DECREASE';
const cfg = DMART_REASONS_CONFIG[mode];
const currentCode = isRemove ? state.selectedDecreaseReason : state.selectedIncreaseReason;
if (cfg.extra.some((r) => r.code === currentCode)) {
state.reasonSheetExpanded = true;
}
el.reasonSheetDot.style.background = isRemove ? 'var(--ui-remove)' : 'var(--ui-add)';
el.reasonSheetTitle.textContent = isRemove ? 'Select Removal Reason (DECREASE)' : 'Select Addition Reason (INCREASE)';
renderCustomReasonSheetOptions();
el.customReasonOverlay.classList.remove('hidden');
el.customReasonOverlay.classList.add('flex');
}
function closeCustomReasonSheet() {
el.customReasonOverlay.classList.add('hidden');
el.customReasonOverlay.classList.remove('flex');
}
function createReasonOptionRow(r, mode, isSelected) {
const isRemove = mode === 'DECREASE';
const accentColor = isRemove ? 'var(--ui-remove)' : 'var(--ui-add)';
const softBg = isRemove ? 'var(--ui-remove-soft)' : 'var(--ui-add-soft)';
const borderCol = isRemove ? 'var(--ui-remove-border)' : 'var(--ui-add-border)';
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'reason-option-btn border';
btn.style.background = isSelected ? softBg : 'var(--ui-surface-subtle)';
btn.style.borderColor = isSelected ? borderCol : 'var(--ui-border)';
btn.style.color = 'var(--ui-text)';
const badgeHtml = r.badge
? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded" style="background: ${softBg}; color: ${accentColor};">${escHtml(r.badge)}</span>`
: '';
btn.innerHTML = `
<div class="flex items-center gap-2 min-w-0">
<span class="w-4 h-4 rounded-full border flex items-center justify-center shrink-0" style="border-color: ${isSelected ? accentColor : 'var(--ui-border-strong)'};">
${isSelected ? `<span class="w-2 h-2 rounded-full" style="background: ${accentColor};"></span>` : ''}
</span>
<span class="truncate font-semibold">${escHtml(r.label)}</span>
</div>
<div class="flex items-center gap-1.5 shrink-0">
${badgeHtml}
</div>
`;
btn.addEventListener('click', () => {
if (isRemove) {
state.selectedDecreaseReason = r.code;
} else {
state.selectedIncreaseReason = r.code;
}
if (state.pendingModal && state.pendingModal.mode === mode) {
el.lblModalSelectedReason.textContent = r.label;
}
closeCustomReasonSheet();
});
return btn;
}
function renderCustomReasonSheetOptions() {
const mode = state.reasonSheetMode;
const cfg = DMART_REASONS_CONFIG[mode];
const currentCode = mode === 'DECREASE' ? state.selectedDecreaseReason : state.selectedIncreaseReason;
el.reasonPrimaryList.innerHTML = '';
cfg.primary.forEach((r) => {
el.reasonPrimaryList.appendChild(createReasonOptionRow(r, mode, r.code === currentCode));
});
el.reasonExpandedList.innerHTML = '';
cfg.extra.forEach((r) => {
el.reasonExpandedList.appendChild(createReasonOptionRow(r, mode, r.code === currentCode));
});
const extraCount = cfg.extra.length;
if (state.reasonSheetExpanded) {
el.reasonExpandedList.classList.remove('hidden');
el.lblExpandMoreReasons.textContent = `Hide Additional Reasons (${extraCount})`;
el.iconExpandChevron.style.transform = 'rotate(180deg)';
} else {
el.reasonExpandedList.classList.add('hidden');
el.lblExpandMoreReasons.textContent = `+ Expand All Other Reasons (${extraCount} more)`;
el.iconExpandChevron.style.transform = 'rotate(0deg)';
}
}
function openConfirmModal(mode) {
const p = state.currentProduct;
if (!p || state.role === 'VIEW_ONLY') return;
const rawQty = parseInt(el.qtyInput.value, 10);
const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
const isRemove = mode === 'DECREASE';
const effectiveQty = isRemove ? Math.min(qty, p.onHand) : qty;
if (isRemove && effectiveQty <= 0) {
showToast('On Hand is already 0', 'var(--ui-remove)');
return;
}
state.selectedDecreaseReason = 'STOCK_SUBTRACTION';
state.selectedIncreaseReason = 'STOCK_ADDITION';
const reasonCode = isRemove ? state.selectedDecreaseReason : state.selectedIncreaseReason;
const afterQty = isRemove ? (p.onHand - effectiveQty) : (p.onHand + effectiveQty);
const lineEgp = formatPrice(effectiveQty * (Number(p.price) || 0));
state.pendingModal = { mode, qty: effectiveQty, afterQty };
el.modalTitle.textContent = isRemove ? 'Confirm Stock Removal' : 'Confirm Stock Addition';
el.modalProductSub.textContent = `${p.name} (SKU ${p.sku})`;
el.modalBeforeQty.textContent = String(p.onHand);
el.modalAfterQty.textContent = String(afterQty);
el.modalTotalEgp.textContent = `${lineEgp} EGP`;
el.lblModalSelectedReason.textContent = getReasonLabel(mode, reasonCode);
el.modalNoteInput.value = el.noteInput.value || '';
if (isRemove) {
el.modalBadgeIcon.textContent = '−';
el.modalBadgeIcon.style.background = 'var(--ui-remove-soft)';
el.modalBadgeIcon.style.color = 'var(--ui-remove)';
el.modalDeltaPill.textContent = `−${effectiveQty}`;
el.modalDeltaPill.style.background = 'var(--ui-remove-soft)';
el.modalDeltaPill.style.color = 'var(--ui-remove)';
el.modalAfterQty.style.color = 'var(--ui-remove)';
el.btnModalConfirm.textContent = `Remove ${effectiveQty}`;
el.btnModalConfirm.style.background = 'var(--ui-remove)';
} else {
el.modalBadgeIcon.textContent = '+';
el.modalBadgeIcon.style.background = 'var(--ui-add-soft)';
el.modalBadgeIcon.style.color = 'var(--ui-add)';
el.modalDeltaPill.textContent = `+${effectiveQty}`;
el.modalDeltaPill.style.background = 'var(--ui-add-soft)';
el.modalDeltaPill.style.color = 'var(--ui-add)';
el.modalAfterQty.style.color = 'var(--ui-add)';
el.btnModalConfirm.textContent = `Add ${effectiveQty}`;
el.btnModalConfirm.style.background = 'var(--ui-add)';
}
el.confirmModalOverlay.classList.remove('hidden');
el.confirmModalOverlay.classList.add('flex');
}
function closeConfirmModal() {
state.pendingModal = null;
el.confirmModalOverlay.classList.add('hidden');
el.confirmModalOverlay.classList.remove('flex');
}
async function commitConfirmedAdjustment() {
if (!state.pendingModal || !state.currentProduct || state.role === 'VIEW_ONLY') return;
const p = state.currentProduct;
const { mode, qty } = state.pendingModal;
const isRemove = mode === 'DECREASE';
const reasonCode = isRemove ? state.selectedDecreaseReason : state.selectedIncreaseReason;
const reasonLabel = getReasonLabel(mode, reasonCode);
const noteText = (el.modalNoteInput.value || el.noteInput.value || '').trim();
if (!p.id) {
showToast('Reload product before adjusting stock', 'var(--ui-remove)');
return;
}
const shelfPlan = pickBestShelfLocation(p.rawDetail, mode, qty);
if (!shelfPlan || !shelfPlan.location) {
addLog('ERROR', 'No valid NORMAL shelf location found for adjustment', p.rawDetail);
showToast('No safe shelf location found for this product', 'var(--ui-remove)');
return;
}
const payload = {
notes: noteText || '',
reason: reasonCode,
stock_delta: isRemove ? -qty : qty,
type: mode,
location: shelfPlan.location,
sku: p.sku
};
if (shelfPlan.rawExpiryIso) {
payload.expiry_date = shelfPlan.rawExpiryIso;
}
el.btnModalConfirm.disabled = true;
el.btnModalConfirm.textContent = 'Syncing DMart...';
const wh = state.warehouseId || 'd24a9f96-f6bc-43b0-af78-b7067f0c901c';
const adjPath = `/v2/entity/HF_EG/warehouse/${wh}/product/${p.id}/stock-adjustment`;
const res = await executeLiveDmartCall('POST', adjPath, payload);
el.btnModalConfirm.disabled = false;
if (!res.ok) {
showToast(`DMart Error (${res.status}): Adjustment rejected`, 'var(--ui-remove)');
return;
}
const beforeQty = p.onHand;
const delta = isRemove ? -qty : qty;
const afterQty = Math.max(0, beforeQty + delta);
triggerStockEditVibration(mode);
playSoundOnly(isRemove ? 'remove' : 'add');
el.qtyInput.value = '1';
el.noteInput.value = '';
el.modalNoteInput.value = '';
recordShiftOperation(p, delta, reasonCode, noteText, beforeQty, afterQty, shelfPlan.location);
closeConfirmModal();
showToast(`${isRemove ? 'Removed' : 'Added'} ${qty} (${reasonLabel})`, isRemove ? 'var(--ui-remove)' : 'var(--ui-add)');
await liveSearchDmartProduct(p.sku, { ...p, onHand: afterQty });
}
function openFullInfoModal() {
const p = state.currentProduct;
if (!p) return;
const raw = p.rawDetail || {};
el.fullInfoSubtitle.textContent = `SKU ${p.sku} · ID ${p.id || '—'}`;
const vp = raw.vendor_price || {};
const priceTmart = vp['783758'] != null ? `${formatPrice(vp['783758'])} EGP` : `${formatPrice(p.price)} EGP`;
const priceTkiosk = vp['791515'] != null ? `${formatPrice(vp['791515'])} EGP` : '—';
const locs = Array.isArray(raw.locations_with_expiry_date) ? raw.locations_with_expiry_date : [];
const allBarcodes = (p.barcodes && p.barcodes.length) ? p.barcodes.join(' , ') : p.barcode;
const fieldRow = (label, val, mono = true, isRtl = false) => `
<div class="flex items-start justify-between gap-2 py-1.5 border-b" style="border-color: var(--ui-border);">
<span style="color: var(--ui-text-secondary);">${escHtml(label)}</span>
<span class="${mono ? 'font-mono-num' : ''} font-semibold text-right break-all" ${isRtl ? 'dir="rtl"' : ''} style="color: var(--ui-text);">${escHtml(nn(val, '—'))}</span>
</div>
`;
let locsHtml = '';
if (locs.length === 0) {
locsHtml = `<div class="text-xs py-2" style="color: var(--ui-text-muted);">No shelf locations reported.</div>`;
} else {
locsHtml = locs.map((l) => {
const locCode = l.location || l.location_code || '—';
const locType = l.location_type || 'NORMAL';
const exp = l.expiry_date ? String(l.expiry_date).slice(0, 10) : 'N/A';
const q = Number(nn(l.qty, l.quantity, 0));
const isSelected = (state.selectedShelfLocation || p.location) === locCode;
return `
<button
type="button"
data-pick-shelf="${escHtml(locCode)}"
class="w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2"
style="background: ${isSelected ? 'var(--ui-primary-soft)' : 'var(--ui-surface-subtle)'}; border-color: ${isSelected ? 'var(--ui-primary-border)' : 'var(--ui-border)'};"
>
<div>
<div class="font-mono-num font-bold text-xs" style="color: var(--ui-text);">${escHtml(locCode)} <span class="text-[10px] font-normal" style="color: var(--ui-text-secondary);">(${escHtml(locType)})</span></div>
<div class="font-mono-num text-[11px] mt-0.5" style="color: var(--ui-text-secondary);">Expiry: ${escHtml(exp)}</div>
</div>
<div class="text-right font-mono-num">
<div class="text-sm font-bold" style="color: var(--ui-primary);">${q} pcs</div>
<div class="text-[10px]" style="color: var(--ui-text-muted);">${isSelected ? 'Selected Shelf' : 'Tap to target'}</div>
</div>
</button>
`;
}).join('');
}
el.fullInfoBody.innerHTML = `
<div class="p-3 rounded-xl border space-y-1" style="background: var(--ui-surface-subtle); border-color: var(--ui-border);">
<div class="text-[10px] font-bold uppercase tracking-wider mb-1" style="color: var(--ui-primary);">Shelf Locations &amp; Expiry Batches (${locs.length})</div>
<div class="space-y-1.5">${locsHtml}</div>
</div>
<div class="p-3 rounded-xl border space-y-0.5" style="background: var(--ui-surface-subtle); border-color: var(--ui-border);">
<div class="text-[10px] font-bold uppercase tracking-wider mb-1" style="color: var(--ui-primary);">Inventory &amp; Pricing Metadata</div>
${fieldRow('English Name', p.name, false, false)}
${fieldRow('Arabic Name (ar-EG)', p.nameAr || '—', false, true)}
${fieldRow('SKU', p.sku)}
${fieldRow('All Barcodes', allBarcodes)}
${fieldRow('tMart Price (783758)', priceTmart)}
${fieldRow('tKiosk Price (791515)', priceTkiosk)}
${fieldRow('On Hand Quantity', p.onHand)}
${fieldRow('Reserved Quantity', p.reserved)}
${fieldRow('In-Transit Incoming', nn(raw.intransit_incoming_qty, 0))}
${fieldRow('In-Transit Outgoing', nn(raw.intransit_outgoing_qty, 0))}
${fieldRow('Blocked / Pending Qty', `${nn(raw.blocked_qty, 0)} / ${nn(raw.blocked_pending_qty, 0)}`)}
${fieldRow('Sales Buffer', nn(raw.sales_buffer, 0))}
${fieldRow('Min Shelf Life (Days)', nn(raw.min_shelf_life, '—'))}
${fieldRow('Can Expire', raw.can_expire !== undefined ? String(raw.can_expire) : '—')}
${fieldRow('Sold By Piece / Weighted', `${nn(raw.sold_by_piece, true)} / ${nn(raw.is_weighted, false)}`)}
${fieldRow('Catalog Category ID', raw.catalog_category_id || '—')}
${fieldRow('Last Updated At', raw.updated_at ? String(raw.updated_at).replace('T', ' ').slice(0, 19) : '—')}
</div>
`;
el.fullInfoBody.querySelectorAll('[data-pick-shelf]').forEach((btn) => {
btn.addEventListener('click', () => {
const loc = btn.getAttribute('data-pick-shelf');
state.selectedShelfLocation = loc;
const chosen = pickBestShelfLocation(p.rawDetail, 'DECREASE', 1);
if (chosen) {
p.location = chosen.location;
p.expiry = chosen.expiry;
p.rawExpiryIso = chosen.rawExpiryIso;
}
renderProduct();
closeFullInfoModal();
showToast(`Targeted Shelf ${loc}`);
});
});
el.fullInfoModalOverlay.classList.remove('hidden');
el.fullInfoModalOverlay.classList.add('flex');
}
function closeFullInfoModal() {
el.fullInfoModalOverlay.classList.add('hidden');
el.fullInfoModalOverlay.classList.remove('flex');
}
let roiCanvas = null;
let roiCtx = null;
function applyBarcodeTrimRules(rawCode) {
let code = String(rawCode || '').trim();
if (!code) return '';
if (state.trimLeadingZero && code.length === 13 && code.startsWith('0')) {
code = code.slice(1);
}
if (state.trimSuffixChars > 0 && code.length > state.trimSuffixChars + 3) {
code = code.slice(0, code.length - state.trimSuffixChars);
}
return code;
}
function pushToCustomWebhook(code) {
const url = String(state.customWebhookUrl || '').trim();
if (!isSafePublicHttpsWebhook(url)) return;
fetch(SMOUHA_GATEWAY_URL + '/api/mobile/webhook-relay', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
targetWebhookUrl: url,
barcode: code,
deviceId: getDeviceId(),
licenseKey: state.licenseKey,
ts: new Date().toISOString()
})
}).catch(() => {});
}
function hasNativeMlKitScanner() {
return Boolean(window.SmouhaNative && typeof window.SmouhaNative.isNativeScannerSupported === 'function' && window.SmouhaNative.isNativeScannerSupported());
}
window.__onNativeBarcodeDetected = function(rawCode, meta) {
state.lastScanMeta = (meta && typeof meta === 'object') ? meta : null;
onBarcodeDetected(rawCode, state.lastScanMeta);
};
window.__onNativeAutoZoomChanged = function(isOn) {
state.scannerAutoZoom = Boolean(isOn);
savePrefsToStorage();
syncPreferenceSwitchesUI();
};
window.__onNativeScannerClosed = function() {
state.cameraOpen = false;
state.torchOn = false;
if (el.cameraBtnLabel) el.cameraBtnLabel.textContent = 'Scan';
if (el.cameraDrawer) el.cameraDrawer.classList.add('hidden');
};
window.__onNativeTorchChanged = function(isOn) {
state.torchOn = Boolean(isOn);
if (el.btnCameraTorch) {
el.btnCameraTorch.style.background = state.torchOn ? '#EA580C' : 'rgba(0,0,0,0.7)';
}
};
function onBarcodeDetected(rawCode, meta) {
const code = applyBarcodeTrimRules(rawCode);
if (!code || state.scanLock) return;
state.scanLock = true;
const lookupStartMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
if (state.scannerTimingLogs && meta && typeof meta.decodeMs === 'number') {
addLog('PERF', 'Native decode timing', { decodeMs: meta.decodeMs, frame: `${meta.frameW || 0}x${meta.frameH || 0}`, roi: meta.roi || 'CENTER', fastPath: Boolean(meta.fastPath) });
}
addLog('SCAN', `Barcode decoded: ${code}`, '');
el.cameraFlashOverlay.style.opacity = '1';
el.cameraReticleBox.style.borderColor = '#22C55E';
el.cameraStatusBadge.textContent = `Locked: ${code}`;
el.scanSearchInput.value = code;
el.btnClearInput.classList.remove('hidden');
pushToCustomWebhook(code);
if (!state.keepCameraOpen) {
setTimeout(() => {
el.cameraFlashOverlay.style.opacity = '0';
el.cameraReticleBox.style.borderColor = 'rgba(251, 146, 60, 0.75)';
stopCamera();
}, 120);
} else {
setTimeout(() => {
el.cameraFlashOverlay.style.opacity = '0';
el.cameraReticleBox.style.borderColor = 'rgba(251, 146, 60, 0.75)';
el.cameraStatusBadge.textContent = 'HD 60fps · Point at next barcode';
}, 260);
}
const cooldown = state.keepCameraOpen ? Math.max(400, Number(state.scanCooldownMs) || 1000) : 350;
if (state.autoSubmitScan) {
liveSearchDmartProduct(code).finally(() => {
if (state.scannerTimingLogs) {
const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
addLog('PERF', 'Product lookup timing', { lookupMs: Math.max(0, Math.round(nowMs - lookupStartMs)) });
}
setTimeout(() => { state.scanLock = false; }, cooldown);
});
} else {
playSoundOnly('scan');
showToast(`Scanned: ${code}`);
setTimeout(() => { state.scanLock = false; }, cooldown);
}
}
async function applyCameraZoomLevel(zoomVal) {
state.cameraZoom = zoomVal;
el.btnCameraZoom.textContent = `${zoomVal}x`;
if (hasNativeMlKitScanner() && state.cameraOpen) {
try { window.SmouhaNative.setScannerZoom(Number(zoomVal) || 1); } catch (e) {}
return;
}
let appliedHardware = false;
if (state.cameraStream) {
const track = state.cameraStream.getVideoTracks()[0];
if (track && typeof track.getCapabilities === 'function') {
try {
const caps = track.getCapabilities();
if (caps && caps.zoom) {
const clamped = Math.max(caps.zoom.min, Math.min(caps.zoom.max, zoomVal));
await track.applyConstraints({ advanced: [{ zoom: clamped }] });
appliedHardware = true;
}
} catch (e) {}
}
}
el.cameraVideo.style.transform = appliedHardware ? 'scale(1)' : `scale(${zoomVal})`;
}
async function toggleCamera() {
if (state.cameraOpen) {
stopCamera();
return;
}
state.cameraOpen = true;
state.scanLock = false;
state.cameraZoom = Number(state.defaultCameraZoom) || 1;
el.btnCameraZoom.textContent = `${state.cameraZoom}x`;
if (hasNativeMlKitScanner()) {
el.cameraDrawer.classList.add('hidden');
el.cameraBtnLabel.textContent = 'Close';
try {
const ok = window.SmouhaNative.startNativeScanner(JSON.stringify({
zoom: state.cameraZoom,
autoTorch: Boolean(state.autoTorch),
keepOpen: Boolean(state.keepCameraOpen),
formatProfile: state.scannerFormatProfile || 'PRODUCT',
resolutionProfile: state.scannerResolutionProfile || 'FAST',
autoZoom: Boolean(state.scannerAutoZoom),
fast1d: Boolean(state.scannerFast1d)
}));
if (ok) {
addLog('SCAN', 'Started Native CameraX + ML Kit Bundled Scanner', '');
return;
}
} catch (e) {}
}
el.cameraVideo.classList.add('opacity-0');
el.cameraWarmupOverlay.classList.remove('hidden', 'opacity-0');
el.cameraDrawer.classList.remove('hidden');
el.cameraBtnLabel.textContent = 'Close';
el.cameraStatusBadge.textContent = 'Starting HD camera...';
try {
let stream = null;
const facing = state.cameraFacing || 'environment';
const constraintTiers = [
{
facingMode: { ideal: facing },
width: { ideal: 1920, min: 1280 },
height: { ideal: 1080, min: 720 },
frameRate: { ideal: 60, min: 30 }
},
{
facingMode: { ideal: facing },
width: { ideal: 1280 },
height: { ideal: 720 },
frameRate: { ideal: 30 }
},
{
facingMode: facing
},
true
];
for (let ti = 0; ti < constraintTiers.length; ti++) {
try {
stream = await navigator.mediaDevices.getUserMedia({
video: constraintTiers[ti],
audio: false
});
if (stream) break;
} catch (tierErr) {
if (ti === constraintTiers.length - 1) throw tierErr;
}
}
if (!state.cameraOpen) {
stream.getTracks().forEach((t) => t.stop());
return;
}
state.cameraStream = stream;
const track = stream.getVideoTracks()[0];
if (track && typeof track.applyConstraints === 'function') {
track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
if (state.autoTorch) {
state.torchOn = true;
el.btnCameraTorch.style.background = '#EA580C';
track.applyConstraints({ advanced: [{ torch: true }] }).catch(() => {});
}
}
el.cameraVideo.srcObject = stream;
await el.cameraVideo.play();
await applyCameraZoomLevel(state.cameraZoom);
requestAnimationFrame(() => {
if (!state.cameraOpen) return;
el.cameraVideo.classList.remove('opacity-0');
el.cameraWarmupOverlay.classList.add('opacity-0');
setTimeout(() => {
if (state.cameraOpen) el.cameraWarmupOverlay.classList.add('hidden');
}, 160);
});
const hasRustTurbo = Boolean(window.ZXing && window.ZXing.BrowserMultiFormatReader);
if (hasRustTurbo) {
state.zxingReader = new window.ZXing.BrowserMultiFormatReader();
}
if ('BarcodeDetector' in window) {
const isWasmOn = Boolean(window.ZXing && typeof window.ZXing.isRustWasmActive === 'function' && window.ZXing.isRustWasmActive());
el.cameraStatusBadge.textContent = isWasmOn ? 'Rust WASM Turbo + Pro ROI · Point at barcode' : 'Pro ROI · Point at barcode';
const detector = new window.BarcodeDetector({
formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code', 'data_matrix']
});
if (!roiCanvas) {
roiCanvas = document.createElement('canvas');
roiCtx = roiCanvas.getContext('2d', { willReadFrequently: true });
}
let tick = 0;
let scanInFlight = false;
state.scannerLoopTimer = setInterval(async () => {
if (!state.cameraOpen || state.scanLock || scanInFlight || el.cameraVideo.readyState < 2) return;
if (el.cameraVideo.paused || el.cameraVideo.ended || document.hidden) return;
scanInFlight = true;
tick += 1;
try {
if (state.zxingReader && typeof state.zxingReader.decodeVideoFrameOnce === 'function') {
const rustFastHit = state.zxingReader.decodeVideoFrameOnce(el.cameraVideo);
if (rustFastHit) {
onBarcodeDetected(rustFastHit);
return;
}
}
const vw = el.cameraVideo.videoWidth;
const vh = el.cameraVideo.videoHeight;
if (tick % 2 === 1 && vw > 300 && vh > 200 && roiCtx) {
const cw = Math.round(vw * 0.72);
const ch = Math.round(vh * 0.42);
const sx = Math.round((vw - cw) / 2);
const sy = Math.round((vh - ch) / 2);
roiCanvas.width = cw;
roiCanvas.height = ch;
roiCtx.drawImage(el.cameraVideo, sx, sy, cw, ch, 0, 0, cw, ch);
const roiCodes = await detector.detect(roiCanvas);
if (roiCodes && roiCodes.length > 0 && roiCodes[0].rawValue) {
onBarcodeDetected(roiCodes[0].rawValue);
return;
}
} else {
const barcodes = await detector.detect(el.cameraVideo);
if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
onBarcodeDetected(barcodes[0].rawValue);
return;
}
}
} catch (e) {} finally {
scanInFlight = false;
}
}, 50);
addLog('SCAN', 'Started 50ms Rust WASM Turbo + Center-ROI BarcodeDetector', '');
return;
}
if (hasRustTurbo && state.zxingReader) {
el.cameraStatusBadge.textContent = 'Rust WASM Turbo · Scanning barcode...';
state.zxingReader.decodeFromVideoElementContinuously(el.cameraVideo, (result) => {
if (!state.cameraOpen || state.scanLock) return;
if (result && typeof result.getText === 'function') {
onBarcodeDetected(result.getText());
} else if (result && result.text) {
onBarcodeDetected(result.text);
}
});
}
} catch (err) {
addLog('ERROR', 'Camera init failed', String(err && err.message ? err.message : err));
state.cameraOpen = false;
el.cameraBtnLabel.textContent = 'Scan';
el.cameraWarmupOverlay.classList.add('hidden');
el.cameraStatusBadge.textContent = 'Allow camera permission & tap Scan';
if (window.SmouhaNative && typeof window.SmouhaNative.ensureCameraPermission === 'function') {
try { window.SmouhaNative.ensureCameraPermission(); } catch (e) {}
}
}
}
function stopCamera() {
state.cameraOpen = false;
el.cameraBtnLabel.textContent = 'Scan';
if (hasNativeMlKitScanner()) {
try { window.SmouhaNative.stopNativeScanner(); } catch (e) {}
}
if (state.scannerLoopTimer) {
clearInterval(state.scannerLoopTimer);
state.scannerLoopTimer = null;
}
if (state.zxingReader) {
try { state.zxingReader.reset(); } catch (e) {}
state.zxingReader = null;
}
if (state.cameraStream) {
try {
state.cameraStream.getTracks().forEach((t) => t.stop());
} catch (e) {}
state.cameraStream = null;
}
try {
el.cameraVideo.classList.add('opacity-0');
el.cameraVideo.pause();
el.cameraVideo.srcObject = null;
el.cameraVideo.removeAttribute('src');
el.cameraVideo.load();
} catch (e) {}
el.cameraWarmupOverlay.classList.remove('hidden', 'opacity-0');
el.cameraDrawer.classList.add('hidden');
}
function applyZoomTransform() {
const z = state.zoom;
if (z.scale <= 1.01) {
z.scale = 1;
z.panX = 0;
z.panY = 0;
}
el.zoomModalImg.style.transform = `translate3d(${z.panX}px, ${z.panY}px, 0px) scale(${z.scale})`;
}
function resetZoomAndPan() {
state.zoom.scale = 1;
state.zoom.panX = 0;
state.zoom.panY = 0;
applyZoomTransform();
}
function zoomToPoint(newScale, clientX, clientY) {
const rect = el.zoomViewport.getBoundingClientRect();
const cx = rect.left + rect.width / 2;
const cy = rect.top + rect.height / 2;
const dx = clientX - cx;
const dy = clientY - cy;
const prevScale = state.zoom.scale;
const clamped = Math.max(1, Math.min(6, newScale));
const ratio = clamped / prevScale;
state.zoom.panX = dx - (dx - state.zoom.panX) * ratio;
state.zoom.panY = dy - (dy - state.zoom.panY) * ratio;
state.zoom.scale = clamped;
applyZoomTransform();
}
function openImageZoomModal() {
const p = state.currentProduct;
if (!p) return;
el.zoomModalTitle.textContent = p.name;
el.zoomModalSku.textContent = `SKU ${p.sku}`;
const bestSrc = (p.image && String(p.image).trim()) ? String(p.image).trim() : (el.prodImage.getAttribute('src') || makeSkuFallbackSvg(p.sku));
el.zoomModalImg.src = bestSrc;
resetZoomAndPan();
el.imageZoomModal.classList.remove('hidden');
el.imageZoomModal.classList.add('flex');
}
function closeImageZoomModal() {
el.imageZoomModal.classList.add('hidden');
el.imageZoomModal.classList.remove('flex');
}
on(el.zoomViewport, 'touchstart', (e) => {
if (e.touches.length === 2) {
state.zoom.dragging = false;
const dx = e.touches[0].clientX - e.touches[1].clientX;
const dy = e.touches[0].clientY - e.touches[1].clientY;
state.zoom.pinchStartDist = Math.hypot(dx, dy) || 1;
state.zoom.pinchStartScale = state.zoom.scale;
state.zoom.pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
state.zoom.pinchMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
} else if (e.touches.length === 1) {
const now = Date.now();
const t = e.touches[0];
if (now - state.zoom.lastTapAt < 280) {
const targetScale = state.zoom.scale < 2.2 ? 2.8 : state.zoom.scale < 4.2 ? 4.5 : 1;
if (targetScale === 1) resetZoomAndPan();
else zoomToPoint(targetScale, t.clientX, t.clientY);
state.zoom.lastTapAt = 0;
return;
}
state.zoom.lastTapAt = now;
state.zoom.dragging = true;
state.zoom.startX = t.clientX - state.zoom.panX;
state.zoom.startY = t.clientY - state.zoom.panY;
}
}, { passive: true });
on(el.zoomViewport, 'touchmove', (e) => {
if (e.touches.length === 2) {
e.preventDefault();
const dx = e.touches[0].clientX - e.touches[1].clientX;
const dy = e.touches[0].clientY - e.touches[1].clientY;
const dist = Math.hypot(dx, dy) || 1;
const nextScale = state.zoom.pinchStartScale * (dist / state.zoom.pinchStartDist);
zoomToPoint(nextScale, state.zoom.pinchMidX, state.zoom.pinchMidY);
} else if (e.touches.length === 1 && state.zoom.dragging && state.zoom.scale > 1) {
e.preventDefault();
state.zoom.panX = e.touches[0].clientX - state.zoom.startX;
state.zoom.panY = e.touches[0].clientY - state.zoom.startY;
applyZoomTransform();
}
}, { passive: false });
on(el.zoomViewport, 'touchend', () => {
state.zoom.dragging = false;
});
on(el.zoomViewport, 'mousedown', (e) => {
state.zoom.dragging = true;
state.zoom.startX = e.clientX - state.zoom.panX;
state.zoom.startY = e.clientY - state.zoom.panY;
});
window.addEventListener('mousemove', (e) => {
if (!state.zoom.dragging || state.zoom.scale <= 1) return;
state.zoom.panX = e.clientX - state.zoom.startX;
state.zoom.panY = e.clientY - state.zoom.startY;
applyZoomTransform();
});
window.addEventListener('mouseup', () => {
state.zoom.dragging = false;
});
on(el.zoomViewport, 'dblclick', (e) => {
const targetScale = state.zoom.scale < 2.2 ? 2.8 : state.zoom.scale < 4.2 ? 4.5 : 1;
if (targetScale === 1) resetZoomAndPan();
else zoomToPoint(targetScale, e.clientX, e.clientY);
});
on(el.btnResetZoomPan, 'click', resetZoomAndPan);
function makeSkuFallbackSvg(sku) {
const cleanSku = String(sku || 'SKU').slice(0, 8);
return 'data:image/svg+xml;utf8,' + encodeURIComponent(
`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="22" fill="#EA580C"/><text x="60" y="66" text-anchor="middle" fill="#FFF" font-family="JetBrains Mono,monospace" font-weight="700" font-size="18">${cleanSku}</text></svg>`
);
}
on(el.prodImage, 'load', () => {
el.prodImageSkeleton.classList.add('hidden');
el.prodImage.classList.remove('opacity-0');
});
on(el.prodImage, 'error', () => {
if (!el.prodImage.getAttribute('src')) return;
const p = state.currentProduct;
const fb = makeSkuFallbackSvg(p ? p.sku : 'SKU');
if (el.prodImage.getAttribute('src') !== fb) {
el.prodImage.setAttribute('src', fb);
el.prodImage.src = fb;
}
el.prodImageSkeleton.classList.add('hidden');
el.prodImage.classList.remove('opacity-0');
});
on(el.zoomModalImg, 'error', () => {
if (!el.zoomModalImg.getAttribute('src')) return;
const p = state.currentProduct;
const fb = makeSkuFallbackSvg(p ? p.sku : 'SKU');
if (el.zoomModalImg.getAttribute('src') !== fb) {
el.zoomModalImg.src = fb;
}
});
function renderProduct() {
const p = state.currentProduct;
if (!p) {
el.emptyProductState.classList.remove('hidden');
el.productCardSection.classList.add('hidden');
el.adjustmentCard.classList.add('hidden');
const titleEl = el.emptyProductState.querySelector('.text-sm.font-bold');
const descEl = el.emptyProductState.querySelector('p');
if (state.lastNotFoundQuery) {
el.emptyProductState.style.borderColor = 'var(--ui-remove)';
if (titleEl) {
titleEl.style.color = 'var(--ui-remove)';
titleEl.textContent = 'Product Not Found';
}
if (descEl) {
descEl.textContent = `No product matched "${state.lastNotFoundQuery}". Scan a valid barcode or search by name.`;
}
} else {
el.emptyProductState.style.borderColor = '';
if (titleEl) {
titleEl.style.color = 'var(--ui-text)';
titleEl.textContent = 'Ready to Scan';
}
if (descEl) {
descEl.innerHTML = 'Scan a product barcode, enter a SKU, or type a product name (like <span class="font-mono-num font-semibold">elano</span>) to view live stock.';
}
}
return;
}
state.lastNotFoundQuery = '';
el.emptyProductState.classList.add('hidden');
el.productCardSection.classList.remove('hidden');
el.adjustmentCard.classList.remove('hidden');
const fallbackSvg = makeSkuFallbackSvg(p.sku);
const targetUrl = (p.image && String(p.image).trim()) ? String(p.image).trim() : fallbackSvg;
const activeTargetUrl = el.prodImage.getAttribute('data-target-url') || '';
if (activeTargetUrl !== targetUrl) {
el.prodImage.classList.add('opacity-0');
el.prodImageSkeleton.classList.remove('hidden');
el.prodImageSkeletonSku.textContent = p.sku;
el.prodImage.setAttribute('data-target-url', targetUrl);
el.prodImage.setAttribute('src', targetUrl);
el.prodImage.src = targetUrl;
if (targetUrl.indexOf('data:image/') === 0 || (el.prodImage.complete && el.prodImage.naturalWidth > 0)) {
el.prodImageSkeleton.classList.add('hidden');
el.prodImage.classList.remove('opacity-0');
}
} else if (targetUrl.indexOf('data:image/') === 0 || (el.prodImage.complete && el.prodImage.naturalWidth > 0)) {
el.prodImageSkeleton.classList.add('hidden');
el.prodImage.classList.remove('opacity-0');
}
el.prodName.textContent = p.name;
el.prodSku.textContent = p.sku;
el.prodBarcode.textContent = p.barcode;
el.prodOnHand.textContent = String(p.onHand);
el.prodPrice.textContent = `${formatPrice(p.price)} EGP`;
const resVal = Number(p.reserved) || 0;
el.prodReserved.textContent = String(resVal);
if (resVal >= 1) {
el.reservedMetricCard.style.background = 'var(--ui-remove-soft)';
el.reservedMetricCard.style.borderColor = 'var(--ui-remove-border)';
el.reservedMetricLabel.style.color = 'var(--ui-remove)';
el.reservedMetricLabel.style.fontWeight = '700';
el.prodReserved.style.color = 'var(--ui-remove)';
} else {
el.reservedMetricCard.style.background = 'var(--ui-surface-subtle)';
el.reservedMetricCard.style.borderColor = 'var(--ui-border)';
el.reservedMetricLabel.style.color = 'var(--ui-text-secondary)';
el.reservedMetricLabel.style.fontWeight = '500';
el.prodReserved.style.color = 'var(--ui-text)';
}
el.prodLocation.textContent = p.location;
el.prodExpiry.textContent = p.expiry;
el.prodStatusPill.textContent = p.active ? 'Active' : 'Inactive';
}
function renderAdjustmentControls() {
const p = state.currentProduct;
const isViewOnly = state.role === 'VIEW_ONLY';
el.serverRoleBadge.textContent = isViewOnly ? 'View Only' : 'Full Edit';
if (!p) return;
if (isViewOnly) {
el.viewOnlyNotice.classList.remove('hidden');
el.editControlsContainer.classList.add('hidden');
return;
}
el.viewOnlyNotice.classList.add('hidden');
el.editControlsContainer.classList.remove('hidden');
el.btnTriggerDecrease.disabled = p.onHand <= 0;
}
function renderMovementsView() {
const p = state.currentProduct;
el.movementsView.innerHTML = '';
const movs = (p && Array.isArray(p.movements)) ? p.movements : [];
const total = p ? Math.max(p.totalMovements || 0, movs.length) : 0;
el.movementsTotalBadge.textContent = total > 0 ? `${movs.length} / ${total}` : '0';
if (movs.length === 0) {
el.movementsView.innerHTML = `
<div class="py-5 text-center text-xs" style="color: var(--ui-text-muted);">
${p ? 'No recent movements recorded for this item.' : 'Scan a product to inspect its movement history.'}
</div>
`;
el.btnLoadOlderMovements.classList.add('hidden');
return;
}
movs.forEach((m) => {
const row = document.createElement('div');
row.className = 'flex items-center justify-between py-2.5 px-3 rounded-xl text-xs border';
row.style.background = 'var(--ui-surface-subtle)';
row.style.borderColor = 'var(--ui-border)';
const sign = m.delta > 0 ? `+${m.delta}` : `${m.delta}`;
const deltaColor = m.delta > 0 ? 'var(--ui-add)' : 'var(--ui-remove)';
const noteLine = m.note ? `<div class="text-[11px] truncate mt-0.5" style="color: var(--ui-text-muted);">${escHtml(m.note)}</div>` : '';
row.innerHTML = `
<div class="min-w-0 pr-2">
<div class="font-semibold truncate" style="color: var(--ui-text);">${escHtml(m.type)}</div>
<div class="font-mono-num text-[11px] truncate mt-0.5" style="color: var(--ui-text-secondary);">${escHtml(m.ref)}${m.time ? (' · ' + escHtml(m.time)) : ''}</div>
${noteLine}
</div>
<div class="text-right shrink-0 font-mono-num">
<div class="font-bold text-sm" style="color: ${deltaColor};">${sign}</div>
<div class="text-[11px]" style="color: var(--ui-text-muted);">Bal ${m.balance}</div>
</div>
`;
el.movementsView.appendChild(row);
});
if (p && p.nextMovementCursor && movs.length < total) {
const rem = Math.max(1, total - movs.length);
el.btnLoadOlderMovements.textContent = `Load Older Movements (${rem} earlier records)`;
el.btnLoadOlderMovements.classList.remove('hidden');
} else {
el.btnLoadOlderMovements.classList.add('hidden');
}
}
function renderRecentView() {
el.recentView.innerHTML = '';
el.recentCountBadge.textContent = String(state.recentItems.length);
if (state.recentItems.length === 0) {
el.recentView.innerHTML = `
<div class="py-8 text-center text-xs" style="color: var(--ui-text-muted);">
Your last 8 scanned products will appear here for instant 1-tap switching.
</div>
`;
return;
}
state.recentItems.forEach((item) => {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'ui-interactive-row w-full text-left flex items-center justify-between py-2.5 px-3 rounded-xl text-xs border';
btn.style.background = 'var(--ui-surface-subtle)';
btn.style.borderColor = 'var(--ui-border)';
const thumbHtml = item.image
? `<img src="${escHtml(item.image)}" alt="" referrerpolicy="no-referrer" decoding="async" data-sku="${escHtml(item.sku)}" class="w-10 h-10 rounded-lg object-contain border shrink-0 p-0.5" style="background: var(--ui-surface); border-color: var(--ui-border);" data-hide-on-err="1" />`
: `<div class="w-10 h-10 rounded-lg flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0" style="background: var(--ui-primary-soft); color: var(--ui-primary);">${escHtml(item.sku.slice(-4))}</div>`;
btn.innerHTML = `
<div class="flex items-center gap-2.5 min-w-0 pr-2">
${thumbHtml}
<div class="min-w-0">
<div class="font-bold truncate" style="color: var(--ui-text);">${escHtml(item.name)}</div>
<div class="font-mono-num text-[11px] mt-0.5" style="color: var(--ui-text-secondary);">SKU ${escHtml(item.sku)} · Shelf ${escHtml(item.location)}</div>
</div>
</div>
<div class="text-right shrink-0 font-mono-num">
<div class="text-sm font-bold" style="color: var(--ui-primary);">${item.onHand}</div>
<div class="text-[10px]" style="color: var(--ui-text-muted);">${formatPrice(item.price)} EGP</div>
</div>
`;
btn.addEventListener('click', () => {
el.scanSearchInput.value = item.sku;
el.btnClearInput.classList.remove('hidden');
switchBottomNav('SCANNER');
liveSearchDmartProduct(item.sku, item);
});
el.recentView.appendChild(btn);
});
}
function computeShiftMetrics(shiftObj) {
const target = shiftObj || getActiveShift();
let removedUnits = 0;
let removedValue = 0;
let addedUnits = 0;
let addedValue = 0;
const skuMap = new Map();
(target.entries || []).forEach((e) => {
const u = Math.abs(Number(e.delta) || 0);
const unitPrice = Number(formatPrice(e.unitPrice)) || 0;
const v = Number(formatPrice(nn(e.lineValueEgp, u * unitPrice))) || 0;
if (e.delta < 0) {
removedUnits += u;
removedValue += v;
} else if (e.delta > 0) {
addedUnits += u;
addedValue += v;
}
const skuKey = String(e.sku);
if (!skuMap.has(skuKey)) {
skuMap.set(skuKey, {
sku: skuKey,
name: e.name || `SKU ${skuKey}`,
shelf: e.shelf || '—',
unitPrice: unitPrice,
addedQty: 0,
removedQty: 0,
netQty: 0,
opsCount: 0,
lastAfterQty: nn(e.afterQty, 0)
});
}
const agg = skuMap.get(skuKey);
if (e.delta > 0) agg.addedQty += u;
if (e.delta < 0) agg.removedQty += u;
agg.netQty = agg.addedQty - agg.removedQty;
agg.opsCount += 1;
});
return {
removedUnits,
removedValue: Number(formatPrice(removedValue)),
addedUnits,
addedValue: Number(formatPrice(addedValue)),
netUnits: addedUnits - removedUnits,
netValue: Number(formatPrice(addedValue - removedValue)),
opsCount: (target.entries || []).length,
uniqueSkus: skuMap.size,
productRows: Array.from(skuMap.values())
};
}
function renderShiftView() {
const activeShift = getActiveShift();
const m = computeShiftMetrics(activeShift);
el.shiftSavedCountBadge.textContent = `${state.shifts.length} / ${MAX_SAVED_SHIFTS}`;
el.shiftMetaSubtitle.textContent = `Started ${activeShift.startedAt}`;
el.shiftTitleInput.value = activeShift.title || '';
el.shiftActiveStatusTag.textContent = state.activeShiftIndex === 0 ? '● Current Active Shift' : `Viewing Saved Shift (#${state.activeShiftIndex + 1})`;
el.shiftActiveStatusTag.style.color = state.activeShiftIndex === 0 ? 'var(--ui-add)' : 'var(--ui-primary)';
el.shiftHistoryTabs.innerHTML = '';
state.shifts.forEach((sh, idx) => {
const isSelected = idx === state.activeShiftIndex;
const pill = document.createElement('button');
pill.type = 'button';
pill.className = 'px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all';
pill.style.background = isSelected ? 'var(--ui-primary)' : 'var(--ui-surface-subtle)';
pill.style.borderColor = isSelected ? 'var(--ui-primary)' : 'var(--ui-border)';
pill.style.color = isSelected ? '#FFFFFF' : 'var(--ui-text)';
const labelText = sh.title ? sh.title : `Shift #${state.shifts.length - idx}`;
const opsLen = Array.isArray(sh.entries) ? sh.entries.length : 0;
pill.innerHTML = `
<span>${escHtml(labelText)}</span>
<span class="px-1.5 py-0.2 rounded-full text-[10px] font-mono-num font-bold" style="background: ${isSelected ? 'rgba(255,255,255,0.22)' : 'var(--ui-surface)'}; color: ${isSelected ? '#FFF' : 'var(--ui-text-secondary)'};">${opsLen}</span>
`;
pill.addEventListener('click', () => {
state.activeShiftIndex = idx;
renderShiftView();
});
el.shiftHistoryTabs.appendChild(pill);
});
el.shiftRemovedUnits.textContent = `−${m.removedUnits} pcs`;
el.shiftRemovedValue.textContent = `${formatPrice(m.removedValue)} EGP`;
el.shiftAddedUnits.textContent = `+${m.addedUnits} pcs`;
el.shiftAddedValue.textContent = `${formatPrice(m.addedValue)} EGP`;
const unitSign = m.netUnits > 0 ? '+' : '';
el.shiftNetUnits.textContent = `${unitSign}${m.netUnits} pcs`;
el.shiftNetUnits.style.color = m.netUnits < 0 ? 'var(--ui-remove)' : (m.netUnits > 0 ? 'var(--ui-add)' : 'var(--ui-text)');
el.shiftUniqueSkus.textContent = `${m.uniqueSkus} SKUs · ${m.opsCount} ops`;
if (m.productRows.length === 0) {
el.shiftProductTableContainer.innerHTML = `
<div class="py-7 px-3 text-center text-xs" style="background: var(--ui-surface-subtle); color: var(--ui-text-muted);">
No stock additions or removals recorded in this shift yet. Every + Add or − Remove will automatically summarize here by product &amp; SKU.
</div>
`;
} else {
const rowsHtml = m.productRows.map((row) => {
const netSign = row.netQty > 0 ? `+${row.netQty}` : `${row.netQty}`;
const netColor = row.netQty > 0 ? 'var(--ui-add)' : (row.netQty < 0 ? 'var(--ui-remove)' : 'var(--ui-text-secondary)');
return `
<tr data-jump-sku="${escHtml(row.sku)}" class="cursor-pointer transition-colors hover:opacity-90" style="background: var(--ui-surface);">
<td class="text-left">
<div class="font-bold truncate max-w-[155px]" style="color: var(--ui-text);">${escHtml(row.name)}</div>
<div class="font-mono-num text-[10px] mt-0.5" style="color: var(--ui-text-secondary);">SKU ${escHtml(row.sku)} · ${escHtml(row.shelf)}</div>
</td>
<td class="text-center font-mono-num font-bold" style="color: ${row.removedQty > 0 ? 'var(--ui-remove)' : 'var(--ui-text-muted)'};">
${row.removedQty > 0 ? '−' + row.removedQty : '0'}
</td>
<td class="text-center font-mono-num font-bold" style="color: ${row.addedQty > 0 ? 'var(--ui-add)' : 'var(--ui-text-muted)'};">
${row.addedQty > 0 ? '+' + row.addedQty : '0'}
</td>
<td class="text-right font-mono-num">
<div class="font-extrabold" style="color: ${netColor};">${netSign}</div>
<div class="text-[10px]" style="color: var(--ui-text-muted);">Bal ${row.lastAfterQty}</div>
</td>
</tr>
`;
}).join('');
el.shiftProductTableContainer.innerHTML = `
<table class="shift-summary-table">
<thead>
<tr>
<th class="text-left">Product / SKU</th>
<th class="text-center">Removed</th>
<th class="text-center">Added</th>
<th class="text-right">Net</th>
</tr>
</thead>
<tbody>
${rowsHtml}
</tbody>
<tfoot>
<tr style="background: var(--ui-surface-subtle); font-weight: 800;">
<td class="text-left font-bold" style="color: var(--ui-text);">TOTAL (${m.uniqueSkus} SKUs)</td>
<td class="text-center font-mono-num font-extrabold" style="color: var(--ui-remove);">−${m.removedUnits}</td>
<td class="text-center font-mono-num font-extrabold" style="color: var(--ui-add);">+${m.addedUnits}</td>
<td class="text-right font-mono-num font-extrabold" style="color: ${m.netUnits < 0 ? 'var(--ui-remove)' : (m.netUnits > 0 ? 'var(--ui-add)' : 'var(--ui-text)')};">${unitSign}${m.netUnits}</td>
</tr>
</tfoot>
</table>
`;
el.shiftProductTableContainer.querySelectorAll('[data-jump-sku]').forEach((tr) => {
tr.addEventListener('click', () => {
const targetSku = tr.getAttribute('data-jump-sku');
if (!targetSku) return;
el.scanSearchInput.value = targetSku;
el.btnClearInput.classList.remove('hidden');
switchBottomNav('SCANNER');
liveSearchDmartProduct(targetSku);
});
});
}
el.lblToggleShiftTimeline.textContent = `${state.shiftTimelineExpanded ? 'Hide' : 'Show'} Detailed Operations Timeline (${m.opsCount})`;
el.iconTimelineChevron.textContent = state.shiftTimelineExpanded ? '▴' : '▾';
el.shiftLedgerList.classList.toggle('hidden', !state.shiftTimelineExpanded);
el.shiftLedgerList.innerHTML = '';
(activeShift.entries || []).forEach((op) => {
const isAdd = op.delta > 0;
const sign = isAdd ? `+${op.delta}` : `${op.delta}`;
const color = isAdd ? 'var(--ui-add)' : 'var(--ui-remove)';
const row = document.createElement('div');
row.className = 'p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2';
row.style.background = 'var(--ui-surface-subtle)';
row.style.borderColor = 'var(--ui-border)';
row.innerHTML = `
<div class="min-w-0 pr-2">
<div class="font-bold truncate" style="color: var(--ui-text);">${escHtml(op.name)}</div>
<div class="font-mono-num text-[11px] mt-0.5" style="color: var(--ui-text-secondary);">SKU ${escHtml(op.sku)} · ${escHtml(op.shelf)} · ${escHtml(op.reasonLabel)}</div>
<div class="font-mono-num text-[10px] mt-0.5" style="color: var(--ui-text-muted);">${escHtml(op.ts)} · Stock ${op.beforeQty} → ${op.afterQty}</div>
</div>
<div class="text-right shrink-0 font-mono-num">
<div class="text-sm font-bold" style="color: ${color};">${sign}</div>
<div class="text-[11px] font-semibold mt-0.5" style="color: var(--ui-text-secondary);">${formatPrice(op.lineValueEgp)} EGP</div>
</div>
`;
el.shiftLedgerList.appendChild(row);
});
}
function renderLogsView() {
el.logsView.innerHTML = '';
el.logsCountBadge.textContent = String(state.diagnosticLogs.length);
if (state.diagnosticLogs.length === 0) {
el.logsView.innerHTML = `
<div class="py-6 text-center text-xs" style="color: var(--ui-text-muted);">
No diagnostic logs recorded yet.
</div>
`;
return;
}
state.diagnosticLogs.forEach((lg) => {
const row = document.createElement('div');
row.className = 'p-2 rounded-lg border break-all';
row.style.background = 'var(--ui-surface-subtle)';
row.style.borderColor = 'var(--ui-border)';
const isErr = lg.tag === 'ERROR' || lg.tag === 'WARN';
const tagColor = isErr ? 'var(--ui-remove)' : 'var(--ui-primary)';
row.innerHTML = `
<div class="flex items-center justify-between gap-2">
<span class="font-bold" style="color: ${tagColor};">[${escHtml(lg.tag)}] ${escHtml(lg.message)}</span>
<span class="text-[10px] shrink-0" style="color: var(--ui-text-muted);">${escHtml(lg.ts)}</span>
</div>
${lg.detail ? `<div class="text-[10px] mt-0.5" style="color: var(--ui-text-secondary);">${escHtml(lg.detail)}</div>` : ''}
`;
el.logsView.appendChild(row);
});
}
function renderAll() {
updateLicenseHeaderUI();
renderProduct();
renderAdjustmentControls();
renderMovementsView();
updateShiftBadgesUI();
el.recentCountBadge.textContent = String(state.recentItems.length);
}
function buildShiftSummaryText(shiftObj) {
const sh = shiftObj || getActiveShift();
const m = computeShiftMetrics(sh);
const title = sh.title ? ` (${sh.title})` : '';
const lines = [
`📦 *Smouha Stock DS 60 — Shift Summary${title}*`,
`🕒 Started: ${sh.startedAt}`,
`➖ Total Removed: -${m.removedUnits} pcs (${formatPrice(m.removedValue)} EGP)`,
`➕ Total Added: +${m.addedUnits} pcs (${formatPrice(m.addedValue)} EGP)`,
`📊 Net Change: ${m.netUnits >= 0 ? '+' : ''}${m.netUnits} pcs across ${m.uniqueSkus} SKUs (${m.opsCount} operations)`,
`────────────────────`,
`*Product Summary Table (Per SKU):*`
];
m.productRows.forEach((row, idx) => {
const netSign = row.netQty > 0 ? `+${row.netQty}` : `${row.netQty}`;
lines.push(`${idx + 1}. SKU ${row.sku} | ${row.name} | Removed: -${row.removedQty} | Added: +${row.addedQty} | Net: ${netSign} (Bal ${row.lastAfterQty})`);
});
return lines.join(NL);
}
function buildShiftCsvPayload(shiftObj) {
const sh = shiftObj || getActiveShift();
const m = computeShiftMetrics(sh);
const esc = (v) => escCsvCell(v);
const csvRows = [
['Smouha Stock DS 60 - Shift Summary Report', esc(sh.title || 'Shift'), esc(sh.startedAt)].join(','),
['Total Unique SKUs', m.uniqueSkus, 'Total Removed (-)', -m.removedUnits, 'Total Added (+)', m.addedUnits, 'Net Change', m.netUnits].join(','),
'',
['--- PRODUCT SUMMARY TABLE (BY SKU) ---'].join(','),
['SKU', 'Product Name (EN)', 'Shelf', 'Removed Qty (-)', 'Added Qty (+)', 'Net Qty', 'Last Balance', 'Unit Price EGP'].join(',')
];
m.productRows.forEach((r) => {
csvRows.push([
esc(r.sku),
esc(r.name),
esc(r.shelf),
r.removedQty,
r.addedQty,
r.netQty,
r.lastAfterQty,
formatPrice(r.unitPrice)
].join(','));
});
csvRows.push('');
csvRows.push(['--- DETAILED OPERATIONS TIMELINE ---'].join(','));
csvRows.push(['Time', 'SKU', 'Product Name (EN)', 'Shelf', 'Type', 'Delta Qty', 'Unit Price EGP', 'Total Value EGP', 'Reason', 'Before Qty', 'After Qty', 'Note'].join(','));
(sh.entries || []).forEach((op) => {
csvRows.push([
esc(op.ts),
esc(op.sku),
esc(op.name),
esc(op.shelf),
esc(op.type),
op.delta,
formatPrice(op.unitPrice),
formatPrice(op.lineValueEgp),
esc(op.reasonLabel),
op.beforeQty,
op.afterQty,
esc(op.note)
].join(','));
});
const safeDate = new Date().toISOString().slice(0, 10);
const cleanTitle = (sh.title || 'Shift').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 24);
const fileName = `Smouha-Stock-${cleanTitle}-${safeDate}.csv`;
return {
fileName,
content: UTF8_BOM + csvRows.join(NL),
summaryText: buildShiftSummaryText(sh)
};
}
on(el.navBtnScanner, 'click', () => switchBottomNav('SCANNER'));
on(el.navBtnRecent, 'click', () => switchBottomNav('RECENT'));
on(el.navBtnShift, 'click', () => switchBottomNav('SHIFT'));
on(el.navBtnSettings, 'click', () => switchBottomNav('SETTINGS'));
on(el.btnLicensePopover, 'click', () => switchBottomNav('SETTINGS'));
on(el.btnOpenShiftFromSettings, 'click', () => switchBottomNav('SHIFT'));
on(el.switchSound, 'click', () => {
state.soundEnabled = !state.soundEnabled;
savePrefsToStorage();
syncPreferenceSwitchesUI();
if (state.soundEnabled) playSoundOnly('scan');
showToast(state.soundEnabled ? 'Audio Beep On' : 'Audio Beep Off');
});
on(el.switchVibration, 'click', () => {
state.vibrationEnabled = !state.vibrationEnabled;
savePrefsToStorage();
syncPreferenceSwitchesUI();
if (state.vibrationEnabled) triggerStockEditVibration('INCREASE');
showToast(state.vibrationEnabled ? 'Vibration On (Add/Remove Only)' : 'Vibration Off');
});
on(el.switchNightMode, 'click', () => {
state.theme = state.theme === 'stone' ? 'graphite' : 'stone';
document.documentElement.setAttribute('data-theme', state.theme);
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.theme === 'graphite' ? 'Night Mode Activated' : 'Daylight Mode Activated');
});
on(el.switchKeepCamera, 'click', () => {
state.keepCameraOpen = !state.keepCameraOpen;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.keepCameraOpen ? 'Continuous Batch Scan On' : 'Single Scan Mode On');
});
on(el.switchAutoSubmitScan, 'click', () => {
state.autoSubmitScan = !state.autoSubmitScan;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.autoSubmitScan ? 'Auto-Submit on Scan Enabled' : 'Manual Submit Mode');
});
on(el.switchAutoTorch, 'click', () => {
state.autoTorch = !state.autoTorch;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.autoTorch ? 'Auto-Torch Enabled' : 'Auto-Torch Disabled');
});
on(el.switchTrimLeadingZero, 'click', () => {
state.trimLeadingZero = !state.trimLeadingZero;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.trimLeadingZero ? 'Leading Zero Trim On' : 'Leading Zero Trim Off');
});
on(el.selectCameraFacing, 'change', (e) => {
state.cameraFacing = e.target.value === 'user' ? 'user' : 'environment';
savePrefsToStorage();
showToast(`Camera: ${state.cameraFacing === 'user' ? 'Front' : 'Back'}`);
});
on(el.selectDefaultZoom, 'change', (e) => {
state.defaultCameraZoom = parseFloat(e.target.value) || 1;
savePrefsToStorage();
showToast(`Default Zoom: ${state.defaultCameraZoom}x`);
});
on(el.selectScanCooldown, 'change', (e) => {
state.scanCooldownMs = parseInt(e.target.value, 10) || 1000;
savePrefsToStorage();
showToast(`Scan Cooldown: ${state.scanCooldownMs}ms`);
});
on(el.selectTrimSuffix, 'change', (e) => {
state.trimSuffixChars = parseInt(e.target.value, 10) || 0;
savePrefsToStorage();
showToast(`Suffix Trim: ${state.trimSuffixChars} chars`);
});
on(el.selectScannerFormatProfile, 'change', (e) => {
state.scannerFormatProfile = e.target.value === 'UNIVERSAL' ? 'UNIVERSAL' : 'PRODUCT';
savePrefsToStorage();
showToast(state.scannerFormatProfile === 'UNIVERSAL' ? 'Formats: All + QR/2D' : 'Formats: 1D Product Fast');
});
on(el.selectScannerResProfile, 'change', (e) => {
state.scannerResolutionProfile = e.target.value === 'LONG_RANGE' ? 'LONG_RANGE' : 'FAST';
savePrefsToStorage();
showToast(state.scannerResolutionProfile === 'LONG_RANGE' ? 'Resolution: 1080p Long-Range' : 'Resolution: 720p Fast');
});
on(el.switchScannerFast1d, 'click', () => {
state.scannerFast1d = !state.scannerFast1d;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.scannerFast1d ? '1D Fast Accept Enabled' : '2-Frame Consensus for All');
});
on(el.switchScannerAutoZoom, 'click', () => {
state.scannerAutoZoom = !state.scannerAutoZoom;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.scannerAutoZoom ? 'ML Kit Auto-Zoom Enabled' : 'ML Kit Auto-Zoom Disabled');
});
on(el.switchScannerTimingLogs, 'click', () => {
state.scannerTimingLogs = !state.scannerTimingLogs;
savePrefsToStorage();
syncPreferenceSwitchesUI();
showToast(state.scannerTimingLogs ? 'Timing Telemetry Enabled' : 'Timing Telemetry Disabled');
});
on(el.inputCustomWebhook, 'input', (e) => {
state.customWebhookUrl = String(e.target.value || '').trim();
savePrefsToStorage();
});
const selectAllQtyInput = () => {
try {
el.qtyInput.select();
if (typeof el.qtyInput.setSelectionRange === 'function') {
el.qtyInput.setSelectionRange(0, el.qtyInput.value.length);
}
} catch (e) {}
};
on(el.qtyInput, 'focus', selectAllQtyInput);
on(el.qtyInput, 'click', selectAllQtyInput);
on(el.qtyInput, 'mouseup', (e) => {
e.preventDefault();
selectAllQtyInput();
});
on(el.btnModalReasonTrigger, 'click', () => {
if (state.pendingModal) openCustomReasonSheet(state.pendingModal.mode);
});
on(el.btnCloseReasonSheet, 'click', closeCustomReasonSheet);
on(el.customReasonOverlay, 'click', (e) => {
if (e.target === el.customReasonOverlay) closeCustomReasonSheet();
});
on(el.btnExpandMoreReasons, 'click', () => {
state.reasonSheetExpanded = !state.reasonSheetExpanded;
renderCustomReasonSheetOptions();
});
on(el.btnOpenFullInfo, 'click', openFullInfoModal);
on(el.btnCloseFullInfo, 'click', closeFullInfoModal);
on(el.fullInfoModalOverlay, 'click', (e) => {
if (e.target === el.fullInfoModalOverlay) closeFullInfoModal();
});
async function handleActivateKey(rawInputVal, btnNode, defaultLabel) {
const key = String(rawInputVal || '').trim();
if (!key) {
lockAppToLicenseGate('Please enter your SmouhaMob license key first.');
return;
}
saveSecureLicenseKey(key);
if (btnNode) {
btnNode.disabled = true;
btnNode.textContent = 'Verifying Key...';
}
const ok = await verifyWithUnifiedGateway(key, false);
if (btnNode) {
btnNode.disabled = false;
btnNode.textContent = defaultLabel || 'Activate';
}
if (ok) {
playSoundOnly('scan');
showToast('License Activated & Scanner Unlocked', 'var(--ui-add)');
}
}
on(el.btnGateActivate, 'click', () => handleActivateKey(el.gateLicenseInput.value, el.btnGateActivate, 'Activate & Unlock Scanner'));
on(el.gateLicenseInput, 'keydown', (e) => {
if (e.key === 'Enter') {
e.preventDefault();
handleActivateKey(el.gateLicenseInput.value, el.btnGateActivate, 'Activate & Unlock Scanner');
}
});
on(el.btnConnectLiveKey, 'click', () => handleActivateKey(el.inputLicenseKey.value, el.btnConnectLiveKey, 'Verify'));
on(el.btnCopyDeviceId, 'click', () => copyText(getDeviceId(), 'Device ID'));
on(el.btnGateCopyDeviceId, 'click', () => copyText(getDeviceId(), 'Device ID'));
on(el.scanSearchInput, 'input', (e) => {
const val = e.target.value;
el.btnClearInput.classList.toggle('hidden', !val);
if (state.typeaheadTimer) clearTimeout(state.typeaheadTimer);
if (!val || val.trim().length < 2) {
el.typeaheadDropdown.classList.add('hidden');
return;
}
state.typeaheadTimer = setTimeout(() => {
runTypeaheadSearch(val);
}, 160);
});
on(el.scanSearchInput, 'keydown', (e) => {
if (e.key === 'Enter') {
e.preventDefault();
if (state.typeaheadTimer) clearTimeout(state.typeaheadTimer);
el.typeaheadDropdown.classList.add('hidden');
liveSearchDmartProduct(el.scanSearchInput.value);
}
});
on(el.btnExecSearch, 'click', () => {
if (state.typeaheadTimer) clearTimeout(state.typeaheadTimer);
el.typeaheadDropdown.classList.add('hidden');
liveSearchDmartProduct(el.scanSearchInput.value);
});
on(el.btnClearInput, 'click', () => {
el.scanSearchInput.value = '';
el.btnClearInput.classList.add('hidden');
el.typeaheadDropdown.classList.add('hidden');
el.scanSearchInput.focus();
});
on(el.btnCloseTypeahead, 'click', () => {
el.typeaheadDropdown.classList.add('hidden');
});
on(el.btnToggleCamera, 'click', toggleCamera);
on(el.btnCameraZoom, 'click', () => {
const nextZoom = state.cameraZoom < 1.4 ? 1.5 : (state.cameraZoom < 1.9 ? 2 : 1);
applyCameraZoomLevel(nextZoom);
});
on(el.cameraVideo, 'click', () => {
if (!state.cameraStream) return;
const track = state.cameraStream.getVideoTracks()[0];
if (track && typeof track.applyConstraints === 'function') {
track.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] })
.then(() => track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }))
.catch(() => {});
showToast('Refocused lens');
}
});
on(el.btnCameraTorch, 'click', async () => {
state.torchOn = !state.torchOn;
el.btnCameraTorch.style.background = state.torchOn ? '#EA580C' : 'rgba(0,0,0,0.7)';
if (hasNativeMlKitScanner() && state.cameraOpen) {
try { window.SmouhaNative.setScannerTorch(state.torchOn); } catch (e) {}
return;
}
if (state.cameraStream) {
const track = state.cameraStream.getVideoTracks()[0];
if (track && typeof track.applyConstraints === 'function') {
try {
await track.applyConstraints({ advanced: [{ torch: state.torchOn }] });
} catch (e) {}
}
}
});
on(el.btnOpenImageZoom, 'click', openImageZoomModal);
on(el.btnCloseImageZoom, 'click', closeImageZoomModal);
on(el.imageZoomModal, 'click', (e) => {
if (e.target === el.imageZoomModal) closeImageZoomModal();
});
on(el.btnCopySku, 'click', () => {
if (state.currentProduct) copyText(state.currentProduct.sku, 'SKU');
});
on(el.btnCopyBarcode, 'click', () => {
if (state.currentProduct) copyText(state.currentProduct.barcode, 'Barcode');
});
on(el.btnTriggerDecrease, 'click', () => openConfirmModal('DECREASE'));
on(el.btnTriggerIncrease, 'click', () => openConfirmModal('INCREASE'));
on(el.btnModalCancel, 'click', closeConfirmModal);
on(el.btnModalConfirm, 'click', commitConfirmedAdjustment);
on(el.confirmModalOverlay, 'click', (e) => {
if (e.target === el.confirmModalOverlay) closeConfirmModal();
});
on(el.btnLoadOlderMovements, 'click', loadOlderMovementsPage);
on(el.btnRefreshMovements, 'click', () => {
if (state.currentProduct) {
liveSearchDmartProduct(state.currentProduct.sku, state.currentProduct);
}
});
on(el.btnClearRecent, 'click', () => {
state.recentItems = [];
try { localStorage.removeItem(RECENT_STORAGE_KEY); } catch (e) {}
renderRecentView();
showToast('Cleared Recent list');
});
on(el.shiftTitleInput, 'input', (e) => {
const active = getActiveShift();
active.title = e.target.value;
saveShiftsToStorage();
renderShiftView();
});
on(el.btnNewShiftSheet, 'click', () => {
const nextNum = state.shifts.length + 1;
const fresh = createFreshShiftObject(nextNum, `Shift #${nextNum}`);
state.shifts.unshift(fresh);
if (state.shifts.length > MAX_SAVED_SHIFTS) {
state.shifts = state.shifts.slice(0, MAX_SAVED_SHIFTS);
}
state.activeShiftIndex = 0;
saveShiftsToStorage();
renderShiftView();
showToast(`Opened new shift (Max ${MAX_SAVED_SHIFTS} saved)`);
});
on(el.btnToggleShiftTimeline, 'click', () => {
state.shiftTimelineExpanded = !state.shiftTimelineExpanded;
renderShiftView();
});
on(el.btnCopyShiftReport, 'click', () => {
const active = getActiveShift();
if (!active.entries || active.entries.length === 0) {
showToast('No operations in this shift yet', 'var(--ui-remove)');
return;
}
copyText(buildShiftSummaryText(active), 'Shift Summary');
});
on(el.btnExportShiftCsv, 'click', () => {
const active = getActiveShift();
if (!active.entries || active.entries.length === 0) {
showToast('No shift operations to export yet', 'var(--ui-remove)');
return;
}
const payload = buildShiftCsvPayload(active);
state.lastPreparedCsv = payload;
el.csvModalFileName.textContent = payload.fileName;
if (window.SmouhaNative && typeof window.SmouhaNative.saveAndShareCsv === 'function') {
try {
const resJson = window.SmouhaNative.saveAndShareCsv(payload.fileName, payload.content);
const res = JSON.parse(resJson || '{}');
if (res.ok) {
el.csvSaveLocationNotice.textContent = `Saved directly to phone storage: ${res.savedPath || ('Downloads/' + payload.fileName)}`;
showToast(`Saved to Downloads/${payload.fileName}`, 'var(--ui-add)');
}
} catch (e) {}
} else {
el.csvSaveLocationNotice.textContent = 'Select how you want to share or export this shift CSV file:';
}
el.csvShareModalOverlay.classList.remove('hidden');
el.csvShareModalOverlay.classList.add('flex');
});
on(el.btnCloseCsvModal, 'click', () => {
el.csvShareModalOverlay.classList.add('hidden');
el.csvShareModalOverlay.classList.remove('flex');
});
on(el.csvShareModalOverlay, 'click', (e) => {
if (e.target === el.csvShareModalOverlay) {
el.csvShareModalOverlay.classList.add('hidden');
el.csvShareModalOverlay.classList.remove('flex');
}
});
on(el.btnNativeShareCsv, 'click', async () => {
const { fileName, content, summaryText } = state.lastPreparedCsv;
if (window.SmouhaNative && typeof window.SmouhaNative.saveAndShareCsv === 'function') {
try {
const resJson = window.SmouhaNative.saveAndShareCsv(fileName, content);
const res = JSON.parse(resJson || '{}');
if (res.ok) {
el.csvSaveLocationNotice.textContent = `Saved to: ${res.savedPath || ('Downloads/' + fileName)}`;
showToast('Opened Android Share Sheet', 'var(--ui-add)');
return;
}
} catch (e) {}
}
if (navigator.share) {
try {
const csvFile = new File([content], fileName, { type: 'text/csv;charset=utf-8' });
if (!navigator.canShare || navigator.canShare({ files: [csvFile] })) {
await navigator.share({
title: fileName,
text: summaryText,
files: [csvFile]
});
showToast('Shared CSV file successfully', 'var(--ui-add)');
return;
}
} catch (err) {
if (err && err.name === 'AbortError') return;
}
try {
await navigator.share({
title: fileName,
text: summaryText + NL + NL + content
});
showToast('Shared Shift Data successfully', 'var(--ui-add)');
return;
} catch (err2) {
if (err2 && err2.name === 'AbortError') return;
}
}
try {
const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = fileName;
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
URL.revokeObjectURL(url);
} catch (e) {}
copyText(content, 'CSV Data to Clipboard');
el.csvSaveLocationNotice.textContent = `Copied full CSV to clipboard & triggered download (${fileName}). You can paste it directly into Excel, Google Sheets, or WhatsApp.`;
});
on(el.btnWhatsAppShareShift, 'click', () => {
const summaryText = state.lastPreparedCsv.summaryText || buildShiftSummaryText(getActiveShift());
if (window.SmouhaNative && typeof window.SmouhaNative.shareWhatsAppText === 'function') {
try {
if (window.SmouhaNative.shareWhatsAppText(summaryText)) {
showToast('Opening WhatsApp Share...', 'var(--ui-add)');
return;
}
} catch (e) {}
}
const waUrl = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
window.location.href = waUrl;
});
on(el.btnCopyCsvRaw, 'click', () => {
copyText(state.lastPreparedCsv.content, 'CSV Table');
el.csvSaveLocationNotice.textContent = 'Full CSV copied to clipboard! Open Google Sheets, Excel, or WhatsApp and press Paste.';
});
on(el.btnCopyLogs, 'click', () => {
const text = state.diagnosticLogs.map((l) => `${l.ts} [${l.tag}] ${l.message} ${l.detail}`).join(NL);
copyText(text || 'No logs', 'Logs');
});
on(el.btnClearLogs, 'click', () => {
state.diagnosticLogs = [];
renderLogsView();
});
let hidBuffer = '';
let lastKeyTime = 0;
document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') {
closeConfirmModal();
closeImageZoomModal();
closeCustomReasonSheet();
closeFullInfoModal();
el.csvShareModalOverlay.classList.add('hidden');
el.csvShareModalOverlay.classList.remove('flex');
el.typeaheadDropdown.classList.add('hidden');
return;
}
if (!state.licenseActive) return;
const activeTag = document.activeElement ? document.activeElement.tagName : '';
if (activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA') return;
const now = performance.now();
if (now - lastKeyTime > 60) {
hidBuffer = '';
}
lastKeyTime = now;
if (e.key === 'Enter' && hidBuffer.length >= 4) {
el.scanSearchInput.value = hidBuffer;
el.btnClearInput.classList.remove('hidden');
switchBottomNav('SCANNER');
liveSearchDmartProduct(hidBuffer);
hidBuffer = '';
} else if (e.key.length === 1) {
hidBuffer += e.key;
}
});
setInterval(() => {
if (state.licenseActive && state.remainingSeconds > 0) {
state.remainingSeconds -= 1;
const formatted = formatHMS(state.remainingSeconds);
el.tokenTimerText.textContent = formatted;
el.popoverTimerText.textContent = `${formatted} remaining`;
if (state.remainingSeconds <= 0) {
lockAppToLicenseGate('Your license session timer has expired. Re-activate or contact the administrator.');
}
}
}, 1000);
setInterval(() => {
try {
const savedKey = readSecureLicenseKey();
if (savedKey && state.licenseActive) {
verifyWithUnifiedGateway(savedKey, true);
}
} catch (e) {}
}, 15000);
loadPrefsFromStorage();
loadRecentFromStorage();
loadShiftsFromStorage();
try {
var uaMatch = (navigator.userAgent || '').match(/Chrome\/(\d+)/);
var chromeVer = uaMatch ? parseInt(uaMatch[1], 10) : 120;
var lowMem = navigator.deviceMemory && navigator.deviceMemory <= 3;
if (chromeVer < 88 || lowMem) {
document.documentElement.setAttribute('data-lite-gpu', 'true');
}
} catch (e) {}
addLog('BOOT', 'Smouha Stock v5.17 (CameraX 1.7.0 + Adaptive ROI ML Kit) initialized', { deviceId: getDeviceId() });
document.addEventListener('pointerdown', () => { try { getAudioContext(); } catch (e) {} }, { once: true });
document.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG' && e.target.getAttribute('data-hide-on-err') === '1') { e.target.removeAttribute('data-hide-on-err'); e.target.src = makeSkuFallbackSvg(e.target.getAttribute('data-sku') || 'SKU'); } }, true);
renderAll();
try {
const savedKey = readSecureLicenseKey();
if (savedKey) {
el.inputLicenseKey.value = savedKey;
el.gateLicenseInput.value = savedKey;
el.gateSubtitleText.textContent = 'Verifying your saved license key with Smouha server...';
verifyWithUnifiedGateway(savedKey, false);
} else {
lockAppToLicenseGate('');
}
} catch (e) {
lockAppToLicenseGate('');
}
})();
