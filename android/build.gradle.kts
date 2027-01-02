plugins {
    id("com.android.application") version "8.10.1"
    id("org.jetbrains.kotlin.android") version "2.1.21"
    id("org.jetbrains.kotlin.plugin.compose") version "2.1.21"
    id("com.google.gms.google-services") version "4.4.2" apply false
}
if (file("google-services.json").exists()) apply(plugin = "com.google.gms.google-services")
android {
    namespace = "com.otpmm.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.otpmm.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 6
        versionName = "1.1.1"
    }
    buildFeatures { compose = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    val uploadStore = System.getenv("OTPMM_STORE_FILE")
    if (!uploadStore.isNullOrBlank()) {
        signingConfigs.create("upload") {
            storeFile = file(uploadStore)
            storePassword = System.getenv("OTPMM_STORE_PASSWORD")
            keyAlias = System.getenv("OTPMM_KEY_ALIAS")
            keyPassword = System.getenv("OTPMM_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            if (!uploadStore.isNullOrBlank()) signingConfig = signingConfigs.getByName("upload")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }
}
kotlin { jvmToolchain(17) }
dependencies {
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    implementation("androidx.browser:browser:1.8.0")
    implementation(platform("androidx.compose:compose-bom:2025.05.01"))
    implementation("androidx.fragment:fragment:1.8.9")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.0")
    implementation("com.google.firebase:firebase-messaging:24.1.1")
}
