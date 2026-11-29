import type { AppLanguage } from "@/theme/preferences";

export type AppMessages = {
  popup: {
    supportTitle: string;
    supportDescription: string;
    desktopDownload: string;
    registrationSettings: string;
    cleanSettings: string;
    closeSettings: string;
    selectVideos: string;
    selectorDescription: string;
    selectorOpened: string;
    selectorFailed: string;
    registrationSubtitle: string;
    saving: string;
    loadError: string;
    retry: string;
  };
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
    previewNotice: string;
    storageTitle: string;
  };
  notes: {
    title: string;
    description: string;
    add: string;
    adding: string;
    allowHint: string;
    empty: string;
    counts: (videos: number, notes: number) => string;
    needsAccess: string;
    missing: string;
    unreadable: string;
    allow: string;
    remove: string;
    unsupported: string;
    failed: string;
    statusNone: string;
    statusReady: (videos: number) => string;
    statusAttention: string;
    manage: string;
    app: string;
    appDescription: string;
    appConnect: string;
    appVideos: (videos: number) => string;
    appNotFound: string;
  };
  youtube: {
    title: string;
    description: string;
    loading: string;
    saveError: string;
    stateOn: string;
    stateOff: string;
    helpLabel: (title: string) => string;
    closeHelp: string;
    settingsLabel: string;
    registration: {
      title: string;
      description: string;
      help: string;
      notedTitle: string;
      notedCount: (count: number) => string;
      overlayTitle: string;
      overlayNone: string;
      overlayDim: string;
      overlayBlack: string;
      overlayDescription: string;
    };
    shortsToWatch: {
      title: string;
      description: string;
      help: string;
    };
    clean: {
      enableHint: string;
      title: string;
      description: string;
      help: string;
      optionsTitle: string;
      hideShorts: string;
      hideComments: string;
      hideHomeFeed: string;
      hideRelated: string;
    };
    screenshot: {
      title: string;
      description: string;
      help: string;
    };
    transcript: {
      title: string;
      description: string;
      help: string;
    };
  };
  options: {
    navLabel: string;
    navDescription: string;
    helpNavLabel: string;
    helpNavDescription: string;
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
    languageSelectLabel: string;
    saveError: string;
    helpTitle: string;
    helpDescription: string;
    helpBadge: string;
    helpHeroTitle: string;
    helpHeroDescription: string;
    websiteTitle: string;
    websiteDescription: string;
    emailTitle: string;
    emailDescription: string;
    coffeeTitle: string;
    coffeeDescription: string;
    openWebsiteLabel: string;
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
    popup: {
      supportTitle: "개발 후원하기",
      supportDescription: "커피 한 잔으로 Markori를 응원해 주세요.",
      desktopDownload: "데스크톱 앱 다운받기",
      registrationSettings: "노트 북마크 설정",
      cleanSettings: "YouTube Clean 설정",
      closeSettings: "설정 닫기",
      selectVideos: "영상 선택",
      selectorDescription: "여러 영상을 선택해 URL을 한 번에 복사하세요.",
      selectorOpened: "YouTube에서 영상 카드를 클릭해 선택하세요.",
      selectorFailed: "YouTube 탭을 열고 새로고침한 뒤 다시 눌러 주세요.",
      registrationSubtitle: "북마크 설정",
      saving: "설정을 저장하고 있습니다.",
      loadError: "기능 설정을 불러오지 못했습니다.",
      retry: "다시 시도",
    },
    common: {
      brandName: "Markori",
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
      previewNotice: "프리뷰 단계입니다",
      storageTitle: "저장공간",
    },
    notes: {
      title: "노트 폴더",
      description: "Markdown 노트가 있는 폴더를 연결하면 노트에 들어 있는 YouTube 영상의 썸네일에 북마크가 표시되고, 영상 페이지의 ‘노트에 저장’이 이 폴더에 새 노트를 만듭니다. Obsidian 보관함은 따로 설정할 필요가 없습니다. 있던 파일은 바꾸거나 지우지 않습니다.",
      add: "폴더 연결",
      adding: "폴더를 읽는 중…",
      allowHint: "Chrome이 폴더 접근을 물으면 ‘방문할 때마다 허용’을 고르세요. 그러면 다시 묻지 않습니다.",
      empty: "아직 연결한 폴더가 없습니다.",
      counts: (videos, notes) => `영상 ${videos}개 · 노트 ${notes}개`,
      needsAccess: "접근 허용이 필요합니다.",
      missing: "폴더를 찾을 수 없습니다. 옮기거나 지웠다면 다시 연결해 주세요.",
      unreadable: "폴더를 읽지 못했습니다.",
      allow: "접근 다시 허용",
      remove: "연결 해제",
      unsupported: "이 브라우저에서는 폴더를 연결할 수 없습니다.",
      failed: "폴더를 연결하지 못했습니다. 다시 시도해 주세요.",
      statusNone: "노트 폴더 연결",
      statusReady: (videos) => `노트 영상 ${videos}개`,
      statusAttention: "노트 폴더 확인 필요",
      manage: "노트 폴더 관리",
      app: "유튜브_노트 앱",
      appDescription: "앱에 등록한 영상에 북마크가 표시되고, 앱이 켜져 있으면 ‘노트에 저장’이 앱에 등록합니다.",
      appConnect: "앱 연결",
      appVideos: (videos) => `영상 ${videos}개`,
      appNotFound: "앱을 찾지 못했습니다. 유튜브_노트 앱을 설치하고 실행한 뒤 이 탭으로 돌아오세요.",
    },
    youtube: {
      title: "YouTube 플러그인",
      description: "YouTube의 노트 북마크, 화면 구성, 영상 도구를 필요에 맞게 확장합니다.",
      loading: "YouTube 기능 설정을 불러오는 중입니다.",
      saveError: "설정을 저장하지 못했습니다. 확장 프로그램을 다시 열어 주세요.",
      stateOn: "켜짐",
      stateOff: "꺼짐",
      helpLabel: (title) => `${title} 도움말`,
      closeHelp: "도움말 닫기",
      settingsLabel: "세부 설정 열기",
      registration: {
        title: "노트 북마크",
        description: "노트에 있는 영상에 북마크를 표시하고, 보던 영상을 노트로 저장합니다.",
        help: "켜면 연결한 노트 폴더의 Markdown(.md) 파일에서 YouTube 링크를 찾아, 그 영상의 썸네일에 북마크를 표시합니다. 영상 페이지의 ‘노트에 저장’을 누르면 연결한 폴더의 노트/미분류/채널 이름 폴더에 그 영상의 노트를 만듭니다. Obsidian 보관함처럼 Markdown 노트가 있는 폴더를 연결하세요. 있던 파일은 바꾸거나 지우지 않습니다.",
        notedTitle: "노트에 있는 영상",
        notedCount: (count) => `${count}개`,
        overlayTitle: "썸네일 오버레이",
        overlayNone: "오버레이 없음",
        overlayDim: "반투명 검정 (50%)",
        overlayBlack: "검정으로 가리기",
        overlayDescription: "노트 북마크를 켜면 노트에 있는 영상의 썸네일에 적용합니다.",
      },
      shortsToWatch: {
        title: "YouTube Shorts To Watch",
        description: "Shorts 페이지에 일반 영상으로 열기 버튼을 추가합니다.",
        help: "Shorts 오른쪽 작업 모음의 버튼을 누르면 같은 영상을 일반 YouTube 시청 페이지에서 열 수 있습니다.",
      },
      clean: {
        enableHint: "YouTube Clean을 켜면 선택한 숨김 옵션이 적용됩니다.",
        title: "YouTube Clean",
        description: "원하지 않는 YouTube 화면 요소를 숨기는 클린 모드입니다.",
        help: "Shorts, 댓글, 홈 피드, 관련 영상을 항목별로 숨겨 시청 화면을 단순하게 유지합니다.",
        optionsTitle: "숨길 항목",
        hideShorts: "Shorts",
        hideComments: "댓글",
        hideHomeFeed: "홈 피드",
        hideRelated: "관련 영상",
      },
      screenshot: {
        title: "YouTube Screenshot",
        description: "현재 재생 중인 영상 프레임을 PNG로 저장합니다.",
        help: "영상 플레이어의 카메라 버튼으로 현재 프레임을 원본 영상 크기의 PNG 파일로 저장합니다.",
      },
      transcript: {
        title: "YouTube Transcript",
        description: "영상 자막을 확인·복사하고 Markdown 파일로 저장합니다.",
        help: "일반 시청 페이지에서는 현재 영상의 자막을 자동으로 불러와 확인·복사하거나 Markdown으로 저장할 수 있습니다. Shorts에서는 자막 버튼으로 복사하며, 필요한 경우 비활성 YouTube 시청 탭을 잠시 열어 자막을 읽고 닫습니다. 로그인 없이 사용할 수 있고, 썸네일에는 자막 작업 버튼을 표시하지 않습니다.",
      },
    },
    options: {
      navLabel: "일반",
      navDescription: "셸 표시 설정",
      helpNavLabel: "Help and support",
      helpNavDescription: "지원 안내",
      licensesNavLabel: "오픈소스 라이선스",
      licensesNavDescription: "배포 의존성 고지",
      headerDescription: "확장 프로그램의 테마와 언어를 설정합니다.",
      appearanceTitle: "표시",
      appearanceDescription: "제품 기능과 무관한 셸 환경설정만 유지합니다.",
      themeModeTitle: "테마",
      themeModeDescription: "라이트, 다크 또는 시스템 테마를 선택합니다.",
      railTooltipsTitle: "사이드바 툴팁",
      railTooltipsDescription: "사이드바 아이콘에 마우스를 올리면 이름을 표시합니다.",
      languageTitle: "언어",
      languageDescription: "확장 프로그램에서 사용할 언어를 선택합니다.",
      languageSelectLabel: "언어 설정",
      saveError: "설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      helpTitle: "Help and support",
      helpDescription: "지원 링크와 후원 방법을 확인합니다.",
      helpBadge: "Help and support",
      helpHeroTitle: "지원 안내",
      helpHeroDescription: "웹사이트, 문의 메일과 후원 링크를 제공합니다.",
      websiteTitle: "Iruda 웹사이트",
      websiteDescription: "제품 소개와 다운로드 안내를 확인합니다.",
      emailTitle: "문의 메일",
      emailDescription: "테스트 단계에서는 메일 클라이언트를 열어 빠르게 피드백을 전달할 수 있게 둡니다.",
      coffeeTitle: "GitHub Sponsors",
      coffeeDescription: "GitHub Sponsors 후원 페이지를 엽니다.",
      openWebsiteLabel: "Iruda 웹사이트 열기",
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
    popup: {
      supportTitle: "Support development",
      supportDescription: "Buy Markori a coffee.",
      desktopDownload: "Get desktop app",
      registrationSettings: "Note bookmarks settings",
      cleanSettings: "YouTube Clean settings",
      closeSettings: "Close settings",
      selectVideos: "Select videos",
      selectorDescription: "Select videos to copy their URLs at once.",
      selectorOpened: "Click video cards on YouTube to select them.",
      selectorFailed: "Open a YouTube tab, reload it, and try again.",
      registrationSubtitle: "Bookmark settings",
      saving: "Saving your settings.",
      loadError: "Could not load your feature settings.",
      retry: "Try again",
    },
    common: {
      brandName: "Markori",
      extensionSettings: "Extension shell settings",
      optionsNavigation: "Settings navigation",
      light: "Light",
      dark: "Dark",
      system: "System",
      on: "On",
      off: "Off",
    },
    languageLabels: {
      ko: "Korean",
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
      previewNotice: "This feature is in preview",
      storageTitle: "Storage",
    },
    notes: {
      title: "Note folders",
      description: "Connect a folder of Markdown notes and the YouTube videos linked in them get a bookmark on their thumbnails, and “Save to notes” on a video page adds a new note to this folder. Obsidian vaults need no extra setup. Existing files are never changed or deleted.",
      add: "Connect folder",
      adding: "Reading the folder…",
      allowHint: "When Chrome asks for folder access, choose “Allow on every visit” so it won't ask again.",
      empty: "No folders connected yet.",
      counts: (videos, notes) => `${videos} video${videos === 1 ? "" : "s"} · ${notes} note${notes === 1 ? "" : "s"}`,
      needsAccess: "Needs access again.",
      missing: "Folder not found. If you moved or deleted it, connect it again.",
      unreadable: "Could not read this folder.",
      allow: "Allow access again",
      remove: "Disconnect",
      unsupported: "This browser cannot connect folders.",
      failed: "Could not connect the folder. Please try again.",
      statusNone: "Connect note folder",
      statusReady: (videos) => `${videos} video${videos === 1 ? "" : "s"} in notes`,
      statusAttention: "Check note folders",
      manage: "Manage note folders",
      app: "YouTube Note app",
      appDescription: "Videos registered in the app get a bookmark, and while the app is running “Save to notes” registers the video there.",
      appConnect: "Connect app",
      appVideos: (videos) => `${videos} video${videos === 1 ? "" : "s"}`,
      appNotFound: "The app was not found. Install and start the YouTube Note app, then come back to this tab.",
    },
    youtube: {
      title: "YouTube plugins",
      description: "Extend YouTube with note bookmarks, focus controls, and video tools.",
      loading: "Loading YouTube feature settings.",
      saveError: "Could not save the setting. Reopen the extension and try again.",
      stateOn: "On",
      stateOff: "Off",
      helpLabel: (title) => `${title} help`,
      closeHelp: "Close help",
      settingsLabel: "Open detailed settings",
      registration: {
        title: "Note bookmarks",
        description: "Bookmarks videos that appear in your notes and saves the video you are watching as a note.",
        help: "Finds YouTube links in the Markdown (.md) files of your connected note folders and bookmarks those videos' thumbnails. “Save to notes” on a video page creates that video's note in the connected folder, filed under its channel. Connect a folder of Markdown notes, such as an Obsidian vault. Existing files are never changed or deleted.",
        notedTitle: "Videos in your notes",
        notedCount: (count) => `${count} video${count === 1 ? "" : "s"}`,
        overlayTitle: "Thumbnail overlay",
        overlayNone: "No overlay",
        overlayDim: "Semi-transparent black (50%)",
        overlayBlack: "Solid black",
        overlayDescription: "Applies to thumbnails of videos in your notes when Note bookmarks is on.",
      },
      shortsToWatch: {
        title: "YouTube Shorts To Watch",
        description: "Adds a button that opens a Short as a regular video.",
        help: "Use the button in the Shorts action rail to open the same video on the regular YouTube watch page.",
      },
      clean: {
        enableHint: "Turn on YouTube Clean to apply the selected hiding options.",
        title: "YouTube Clean",
        description: "A clean mode that hides selected YouTube surfaces.",
        help: "Hide Shorts, comments, the home feed, and related videos individually to keep YouTube focused.",
        optionsTitle: "Items to hide",
        hideShorts: "Shorts",
        hideComments: "Comments",
        hideHomeFeed: "Home feed",
        hideRelated: "Related videos",
      },
      screenshot: {
        title: "YouTube Screenshot",
        description: "Saves the current video frame as a PNG image.",
        help: "Use the camera button in the player to save the current frame as a PNG at the source video dimensions.",
      },
      transcript: {
        title: "YouTube Transcript",
        description: "Read and copy video captions, or save them as Markdown.",
        help: "On a regular watch page, read and copy the current video's captions or save them as Markdown. On Shorts, use the transcript button to copy captions; this may briefly open an inactive YouTube watch tab, then close it. No sign-in is required, and thumbnails do not show transcript action buttons.",
      },
    },
    options: {
      navLabel: "General",
      navDescription: "Shell display settings",
      helpNavLabel: "Help and support",
      helpNavDescription: "Support",
      licensesNavLabel: "Open-source licenses",
      licensesNavDescription: "Distribution notices",
      headerDescription: "Choose the appearance and language for this extension.",
      appearanceTitle: "Appearance",
      appearanceDescription: "Only shell-level preferences remain.",
      themeModeTitle: "Theme",
      themeModeDescription: "Choose light, dark, or the system theme.",
      railTooltipsTitle: "Sidebar tooltips",
      railTooltipsDescription: "Show a label when hovering over sidebar icons.",
      languageTitle: "Language",
      languageDescription: "Choose the language for this extension.",
      languageSelectLabel: "Language setting",
      saveError: "Could not save the setting. Please try again shortly.",
      helpTitle: "Help and support",
      helpDescription: "Find support links and ways to support development.",
      helpBadge: "Help and support",
      helpHeroTitle: "Support guidance",
      helpHeroDescription: "Find the website, support email, and donation links.",
      websiteTitle: "Iruda website",
      websiteDescription: "Find product information and downloads.",
      emailTitle: "Support email",
      emailDescription: "During testing, open your mail client to send feedback quickly.",
      coffeeTitle: "GitHub Sponsors",
      coffeeDescription: "Open the GitHub Sponsors page.",
      openWebsiteLabel: "Open the Iruda website",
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
