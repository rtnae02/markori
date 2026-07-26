import type { AppLanguage } from "@/theme/preferences";

export type AppMessages = {
  common: {
    brandName: string;
    extensionSettings: string;
    optionsNavigation: string;
    light: string;
    dark: string;
    system: string;
    on: string;
    off: string;
  };
  languageLabels: Record<AppLanguage, string>;
  sidebar: {
    labels: {
      home: string;
      youtube: string;
      settings: string;
    };
  };
  home: {
    title: string;
    description: string;
  };
  youtube: {
    title: string;
    description: string;
    loading: string;
    saveError: string;
    stateOn: string;
    stateOff: string;
    folder: {
      title: string;
      description: string;
      help: string;
    };
    watched: {
      title: string;
      description: string;
      help: string;
      overlayTitle: string;
      overlayDescription: string;
      overlayNone: string;
      overlayDim: string;
      overlayFull: string;
    };
  };
  options: {
    navLabel: string;
    navDescription: string;
    licensesNavLabel: string;
    licensesNavDescription: string;
    headerDescription: string;
    appearanceTitle: string;
    appearanceDescription: string;
    themeModeTitle: string;
    themeModeDescription: string;
    railTooltipsTitle: string;
    railTooltipsDescription: string;
    languageTitle: string;
    languageDescription: string;
    licensesTitle: string;
    licensesDescription: string;
    licensesLoading: string;
    licensesError: string;
    licensesEmpty: string;
    licensesPackageCount: (count: number) => string;
    licensesCopyrightTitle: string;
    licensesCopyrightEmpty: string;
    licensesNoticeTitle: string;
    licensesTextTitle: string;
    licensesSourceLink: string;
  };
};

const messages: Record<AppLanguage, AppMessages> = {
  ko: {
    common: {
      brandName: "Iruda",
      extensionSettings: "확장 셸 설정",
      optionsNavigation: "설정 내비게이션",
      light: "라이트",
      dark: "다크",
      system: "시스템",
      on: "켜짐",
      off: "꺼짐",
    },
    languageLabels: {
      ko: "한국어",
      en: "English",
    },
    sidebar: {
      labels: {
        home: "홈",
        youtube: "YouTube",
        settings: "설정",
      },
    },
    home: {
      title: "Iruda 기능을 선택해 시작하세요",
      description: "오른쪽 Side Rail에서 사용할 기능을 선택할 수 있습니다.",
    },
    youtube: {
      title: "YouTube 플러그인",
      description: "YouTube 구독 채널을 정리하고 시청 완료 영상을 구분합니다.",
      loading: "YouTube 기능 설정을 불러오는 중입니다.",
      saveError: "설정을 저장하지 못했습니다. 확장 프로그램을 다시 열어 주세요.",
      stateOn: "켜짐",
      stateOff: "꺼짐",
      folder: {
        title: "YouTube Folder",
        description: "구독 채널을 폴더로 분류하는 관리 화면을 YouTube에 추가합니다.",
        help: "기능을 켜면 YouTube 왼쪽 메뉴에 Folder 버튼이 생깁니다. 버튼을 열어 폴더를 만들고 구독 채널을 분류할 수 있습니다.",
      },
      watched: {
        title: "YouTube Watched",
        description: "본 영상을 직접 표시하고 썸네일에서 시청 여부를 구분합니다.",
        help: "영상 플레이어의 체크 버튼으로 시청 완료 상태를 저장합니다. 저장된 상태는 YouTube 목록과 Shorts 썸네일에 표시됩니다.",
        overlayTitle: "시청 완료 오버레이",
        overlayDescription: "시청한 영상의 썸네일을 얼마나 어둡게 표시할지 선택합니다.",
        overlayNone: "오버레이 없음",
        overlayDim: "50% 어둡게",
        overlayFull: "완전히 가리기",
      },
    },
    options: {
      navLabel: "일반",
      navDescription: "셸 표시 설정",
      licensesNavLabel: "오픈소스 라이선스",
      licensesNavDescription: "배포 의존성 고지",
      headerDescription: "새 기능에 공통으로 적용할 셸 표시 방식을 관리합니다.",
      appearanceTitle: "표시",
      appearanceDescription: "제품 기능과 무관한 셸 환경설정만 유지합니다.",
      themeModeTitle: "테마",
      themeModeDescription: "라이트, 다크 또는 시스템 테마를 선택합니다.",
      railTooltipsTitle: "사이드바 툴팁",
      railTooltipsDescription: "사이드바 아이콘에 마우스를 올리면 이름을 표시합니다.",
      languageTitle: "언어",
      languageDescription: "셸에서 사용할 언어를 선택합니다.",
      licensesTitle: "오픈소스 라이선스",
      licensesDescription: "확장 프로그램에 포함된 서드파티 소프트웨어의 저작권 고지와 라이선스 원문입니다.",
      licensesLoading: "라이선스 정보를 불러오는 중입니다.",
      licensesError: "라이선스 정보를 불러오지 못했습니다. 확장 프로그램을 다시 빌드해 주세요.",
      licensesEmpty: "표시할 서드파티 라이선스가 없습니다.",
      licensesPackageCount: (count) => `${count}개 패키지`,
      licensesCopyrightTitle: "저작권 및 고지",
      licensesCopyrightEmpty: "설치된 패키지에 별도 저작권 문구가 포함되지 않았습니다.",
      licensesNoticeTitle: "추가 고지",
      licensesTextTitle: "라이선스 원문",
      licensesSourceLink: "공식 소스 보기",
    },
  },
  en: {
    common: {
      brandName: "Iruda",
      extensionSettings: "Extension shell settings",
      optionsNavigation: "Settings navigation",
      light: "Light",
      dark: "Dark",
      system: "System",
      on: "On",
      off: "Off",
    },
    languageLabels: {
      ko: "한국어",
      en: "English",
    },
    sidebar: {
      labels: {
        home: "Home",
        youtube: "YouTube",
        settings: "Settings",
      },
    },
    home: {
      title: "Choose an Iruda feature to get started",
      description: "Select the feature you want to use from the Side Rail.",
    },
    youtube: {
      title: "YouTube plugins",
      description: "Organize subscribed channels and distinguish videos you have watched.",
      loading: "Loading YouTube feature settings.",
      saveError: "Could not save the setting. Reopen the extension and try again.",
      stateOn: "On",
      stateOff: "Off",
      folder: {
        title: "YouTube Folder",
        description: "Adds a folder management surface for organizing subscribed channels on YouTube.",
        help: "When enabled, a Folder button appears in YouTube's left navigation. Open it to create folders and assign subscribed channels.",
      },
      watched: {
        title: "YouTube Watched",
        description: "Marks videos manually and makes watched thumbnails easy to distinguish.",
        help: "Use the check button in the video player to store watched state. Saved state appears on YouTube lists and Shorts thumbnails.",
        overlayTitle: "Watched overlay",
        overlayDescription: "Choose how strongly watched thumbnails are covered.",
        overlayNone: "No overlay",
        overlayDim: "Dim by 50%",
        overlayFull: "Cover completely",
      },
    },
    options: {
      navLabel: "General",
      navDescription: "Shell display settings",
      licensesNavLabel: "Open-source licenses",
      licensesNavDescription: "Distribution notices",
      headerDescription: "Manage display behavior shared by future features.",
      appearanceTitle: "Appearance",
      appearanceDescription: "Only shell-level preferences remain.",
      themeModeTitle: "Theme",
      themeModeDescription: "Choose light, dark, or the system theme.",
      railTooltipsTitle: "Sidebar tooltips",
      railTooltipsDescription: "Show a label when hovering over sidebar icons.",
      languageTitle: "Language",
      languageDescription: "Choose the language used by the shell.",
      licensesTitle: "Open-source licenses",
      licensesDescription: "Copyright notices and full license texts for third-party software included with this extension.",
      licensesLoading: "Loading license information.",
      licensesError: "License information could not be loaded. Rebuild the extension and try again.",
      licensesEmpty: "There are no third-party licenses to display.",
      licensesPackageCount: (count) => `${count} package${count === 1 ? "" : "s"}`,
      licensesCopyrightTitle: "Copyright and attribution",
      licensesCopyrightEmpty: "The installed package did not include a separate copyright notice.",
      licensesNoticeTitle: "Additional notice",
      licensesTextTitle: "Full license text",
      licensesSourceLink: "View official source",
    },
  },
};

export function getMessages(language: AppLanguage) {
  return messages[language];
}
