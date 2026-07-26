import { getExtensionAssetUrl } from "@/lib/extension";

export type ThirdPartyLicenseNotice = {
  packageName: string;
  version: string;
  license: string;
  copyrightNotices: string[];
  licenseFile: string;
  licenseText: string;
  noticeFile?: string;
  noticeText?: string;
  repository?: string;
  homepage?: string;
};

export type ThirdPartyLicensePayload = {
  generatedAt: string;
  source: "package-lock.json";
  packages: ThirdPartyLicenseNotice[];
};

function isLicenseNotice(value: unknown): value is ThirdPartyLicenseNotice {
  if (!value || typeof value !== "object") {
    return false;
  }

  const notice = value as Partial<ThirdPartyLicenseNotice>;
  return (
    typeof notice.packageName === "string"
    && typeof notice.version === "string"
    && typeof notice.license === "string"
    && Array.isArray(notice.copyrightNotices)
    && notice.copyrightNotices.every((entry) => typeof entry === "string")
    && typeof notice.licenseFile === "string"
    && typeof notice.licenseText === "string"
  );
}

export async function loadThirdPartyLicenses(
  signal?: AbortSignal,
): Promise<ThirdPartyLicensePayload> {
  const response = await fetch(getExtensionAssetUrl("licenses.json"), { signal });

  if (!response.ok) {
    throw new Error(`Unable to load license notices (${response.status})`);
  }

  const payload = await response.json() as Partial<ThirdPartyLicensePayload>;
  if (
    payload.source !== "package-lock.json"
    || typeof payload.generatedAt !== "string"
    || !Array.isArray(payload.packages)
    || !payload.packages.every(isLicenseNotice)
  ) {
    throw new Error("Invalid third-party license payload");
  }

  return payload as ThirdPartyLicensePayload;
}
