import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

const GITHUB_RELEASES_URL =
  "https://github.com/dipbagchi-cloud/qplus/releases/latest";
const GITHUB_MOBILE_ACTIONS_URL =
  "https://github.com/dipbagchi-cloud/qplus/actions/workflows/build-mobile.yml";

function findFirstExistingPath(candidates: string[]): string | null {
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // ignore inaccessible paths
    }
  }
  return null;
}

function streamLocalFile(filePath: string, downloadName: string): NextResponse {
  const fileBuffer = fs.readFileSync(filePath);
  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${downloadName}"`,
      "Content-Length": String(fileBuffer.byteLength),
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform } = await context.params;
  const normalized = platform.toLowerCase();
  const format = request.nextUrl.searchParams.get("format")?.toLowerCase();

  const repoRoot = path.resolve(process.cwd(), "..");

  if (normalized === "status") {
    const winExe = findFirstExistingPath([
      path.join(process.cwd(), "public/downloads/Q.core_0.1.0_x64-setup.exe"),
      path.join(
        repoRoot,
        "desktop/src-tauri/target/release/bundle/nsis/Q.core_0.1.0_x64-setup.exe"
      ),
    ]);
    const winMsi = findFirstExistingPath([
      path.join(process.cwd(), "public/downloads/Q.core_0.1.0_x64_en-US.msi"),
      path.join(
        repoRoot,
        "desktop/src-tauri/target/release/bundle/msi/Q.core_0.1.0_x64_en-US.msi"
      ),
    ]);
    return NextResponse.json({
      windows: {
        directExe: Boolean(winExe) || Boolean(process.env.QCORE_WINDOWS_DOWNLOAD_URL),
        directMsi: Boolean(winMsi),
        exeSizeBytes: winExe ? fs.statSync(winExe).size : null,
        msiSizeBytes: winMsi ? fs.statSync(winMsi).size : null,
      },
      android: {
        directApk: Boolean(process.env.QCORE_ANDROID_DOWNLOAD_URL),
      },
      ios: {
        directIpa: Boolean(process.env.QCORE_IOS_DOWNLOAD_URL),
      },
    });
  }

  if (normalized === "windows") {
    const envUrl =
      process.env.QCORE_WINDOWS_DOWNLOAD_URL ||
      process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL;
    if (envUrl && format !== "msi") {
      return NextResponse.redirect(envUrl);
    }

    if (format === "msi") {
      const msiPath = findFirstExistingPath([
        path.join(process.cwd(), "public/downloads/Q.core_0.1.0_x64_en-US.msi"),
        path.join(
          repoRoot,
          "desktop/src-tauri/target/release/bundle/msi/Q.core_0.1.0_x64_en-US.msi"
        ),
      ]);
      if (msiPath) {
        return streamLocalFile(msiPath, "Q.core_0.1.0_x64.msi");
      }
    } else {
      const exePath = findFirstExistingPath([
        path.join(process.cwd(), "public/downloads/Q.core_0.1.0_x64-setup.exe"),
        path.join(
          repoRoot,
          "desktop/src-tauri/target/release/bundle/nsis/Q.core_0.1.0_x64-setup.exe"
        ),
      ]);
      if (exePath) {
        return streamLocalFile(exePath, "Q.core_0.1.0_x64-setup.exe");
      }
    }

    return NextResponse.redirect(GITHUB_RELEASES_URL);
  }

  if (normalized === "android") {
    const envUrl =
      process.env.QCORE_ANDROID_DOWNLOAD_URL ||
      process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL;
    if (envUrl) {
      return NextResponse.redirect(envUrl);
    }
    const apkPath = findFirstExistingPath([
      path.join(
        repoRoot,
        "mobile/android/app/build/outputs/apk/release/app-release.apk"
      ),
    ]);
    if (apkPath) {
      return streamLocalFile(apkPath, "Q.core-Android.apk");
    }
    return NextResponse.redirect(GITHUB_MOBILE_ACTIONS_URL);
  }

  if (normalized === "ios") {
    const envUrl =
      process.env.QCORE_IOS_DOWNLOAD_URL ||
      process.env.NEXT_PUBLIC_IOS_DOWNLOAD_URL;
    if (envUrl) {
      return NextResponse.redirect(envUrl);
    }
    return NextResponse.redirect(GITHUB_MOBILE_ACTIONS_URL);
  }

  return NextResponse.json({ error: "Unsupported platform" }, { status: 404 });
}
