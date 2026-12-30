plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val updateRepo = (
    project.findProperty("serentyUpdateRepo")?.toString()
        ?: System.getenv("SERENTY_UPDATE_REPO")
        ?: "ll5262769-cmd/serenty-quiz"
).trim().ifEmpty { "ll5262769-cmd/serenty-quiz" }

val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")?.trim().orEmpty()
val keystorePass = System.getenv("ANDROID_KEYSTORE_PASSWORD").orEmpty()
val keyAliasEnv = System.getenv("ANDROID_KEY_ALIAS")?.trim().orEmpty()
val keyPassEnv = System.getenv("ANDROID_KEY_PASSWORD").orEmpty()
val hasReleaseSigning = keystorePath.isNotEmpty() &&
    file(keystorePath).exists() &&
    keystorePass.isNotEmpty() &&
    keyAliasEnv.isNotEmpty() &&
    keyPassEnv.isNotEmpty()

android {
    namespace = "com.serenty.app"
    compileSdk = 35

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "com.serenty.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 12
        versionName = "3.0.0"
        buildConfigField("String", "UPDATE_REPO", "\"$updateRepo\"")
        buildConfigField(
            "String",
            "UPDATE_MANIFEST_URL",
            "\"https://github.com/$updateRepo/releases/latest/download/update-manifest.json\""
        )
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = keystorePass
                keyAlias = keyAliasEnv
                keyPassword = keyPassEnv
                enableV1Signing = true
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
