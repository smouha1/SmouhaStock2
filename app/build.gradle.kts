import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

fun envOrBlank(name: String): String =
    System.getenv(name)?.trim() ?: ""

android {
    namespace = "com.smouha.stock"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.smouha.stock"
        minSdk = 24
        targetSdk = 34
        versionCode = 196
        versionName = "5.18.0"
    }

    signingConfigs {
        create("release") {
            val ksPath = envOrBlank("SMOUHA_KEYSTORE_FILE")
            if (ksPath.isNotEmpty()) {
                storeFile = file(ksPath)
            }
            storePassword = envOrBlank("SMOUHA_KEYSTORE_PASS")
            keyAlias      = envOrBlank("SMOUHA_KEY_ALIAS")
            keyPassword   = envOrBlank("SMOUHA_KEY_PASS")
            enableV1Signing = false
            enableV2Signing = true
            enableV3Signing = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            isDebuggable = false
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.webkit:webkit:1.12.1")

    // Jetpack CameraX 1.7.0 (Stable Camera2Interop V2 + Hardware YUV_420_888 + SurfaceView Preview)
    val cameraxVersion = "1.7.0"
    implementation("androidx.camera:camera-core:$cameraxVersion")
    implementation("androidx.camera:camera-camera2:$cameraxVersion")
    implementation("androidx.camera:camera-lifecycle:$cameraxVersion")
    implementation("androidx.camera:camera-view:$cameraxVersion")

    // Google ML Kit Barcode Scanning (Bundled Offline Model)
    implementation("com.google.mlkit:barcode-scanning:17.3.0")

    // JVM Unit Tests (BarcodeUtils check-digit & DMart URL validation)
    testImplementation("junit:junit:4.13.2")
}
