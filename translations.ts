import type { DashboardTab, UiLanguage } from '../types/analysis';

export interface Translations {
  appName: string;
  tagline: string;
  zeroCostBadge: string;
  newProject: string;
  history: string;
  noHistory: string;
  deleteHistory: string;
  testApi: string;
  testingApi: string;
  tabs: Record<DashboardTab, string>;
  outputLangLabel: string;
  upload: {
    title: string;
    subtitle: string;
    dropzoneTitle: string;
    dropzoneSubtitle: string;
    browseButton: string;
    replaceButton: string;
    deleteButton: string;
    analyzeButton: string;
    analyzingButton: string;
    fileName: string;
    fileSize: string;
    duration: string;
    format: string;
    freeLimitNote: string;
    progressUploading: string;
    progressProcessing: string;
    progressFinalizing: string;
  };
  youtube: {
    title: string;
    subtitle: string;
    inputPlaceholder: string;
    inspectButton: string;
    inspectingButton: string;
    analyzeButton: string;
    analyzingButton: string;
    supportedFormats: string;
    officialNotice: string;
    switchToUpload: string;
    channelLabel: string;
    videoIdLabel: string;
    formatLabel: string;
    shortFormat: string;
    standardFormat: string;
  };
  emptyAnalysis: {
    title: string;
    subtitle: string;
    goUpload: string;
    goYoutube: string;
  };
  analysis: {
    title: string;
    category: string;
    topic: string;
    summary: string;
    storyArc: string;
    beginning: string;
    middle: string;
    ending: string;
    dialogue: string;
    voiceAudio: string;
    bgMusic: string;
    captionsDetected: string;
    importantMoments: string;
    sceneBreakdown: string;
    visual: string;
    spoken: string;
    audio: string;
    caption: string;
  };
  seo: {
    title: string;
    subtitle: string;
    recommendedTitle: string;
    fiveTitles: string;
    description: string;
    hashtags: string;
    tags: string;
    keywords: string;
    targetAudience: string;
    pinnedComment: string;
    searchNotes: string;
    copy: string;
    copied: string;
    copyAll: string;
  };
  thumbnails: {
    title: string;
    subtitle: string;
    zeroCostNote: string;
    regenerate: string;
    downloadPng: string;
    downloadJpg: string;
    headlineLabel: string;
    subheadlineLabel: string;
    accentLabel: string;
    frameSourceLabel: string;
    useVideoFrame: string;
    useStudioBackdrop: string;
    promptTitle: string;
    copyPrompt: string;
    designLabel: string;
  };
  missing: {
    title: string;
    subtitle: string;
    continuitySummary: string;
    noIssues: string;
    problem: string;
    correction: string;
    replacementScene: string;
    visualPrompt: string;
    copyPrompt: string;
  };
  editing: {
    title: string;
    subtitle: string;
    openingHook: string;
    betterEnding: string;
    retentionTips: string;
    captionTips: string;
    editingChecklist: string;
    soundEffects: string;
    transitions: string;
  };
  report: {
    title: string;
    subtitle: string;
    downloadMd: string;
    downloadTxt: string;
    downloadJson: string;
    copyFullReport: string;
    projectSummary: string;
    source: string;
    model: string;
    language: string;
    generatedAt: string;
  };
  watermark: {
    title: string;
    subtitle: string;
    insertButton: string;
    insertedBadge: string;
    enableLabel: string;
    enableHint: string;
    positionLabel: string;
    positions: {
      'bottom-right': string;
      'bottom-left': string;
      'top-right': string;
      'top-left': string;
    };
    sizeLabel: string;
    opacityLabel: string;
    resetButton: string;
    exportButton: string;
    exportCleanButton: string;
    exportingButton: string;
    downloadButton: string;
    exportReadyTitle: string;
    exportReadySubtitle: string;
    selectVideoTitle: string;
    selectVideoSubtitle: string;
    chooseVideoButton: string;
    replaceVideoButton: string;
    removeVideoButton: string;
    fullDurationNote: string;
    progressUploading: string;
    progressRendering: string;
    brandLabel: string;
  };
}

export const TRANSLATIONS: Record<UiLanguage, Translations> = {
  en: {
    appName: 'SUPER EDIT',
    tagline: 'AI Video & Shorts Studio',
    zeroCostBadge: 'Free Tier · Zero-Cost Mode',
    newProject: 'New Project',
    history: 'Saved Projects',
    noHistory: 'No saved analyses yet. Analyze a Short to build your history.',
    deleteHistory: 'Delete',
    testApi: 'Test Free API',
    testingApi: 'Testing...',
    tabs: {
      upload: 'Upload Video',
      youtube: 'YouTube Link',
      watermark: 'My Logo',
      analysis: 'Video Analysis',
      seo: 'SEO Generator',
      thumbnails: 'Thumbnails',
      missing: 'Missing Parts',
      editing: 'Editing Tips',
      report: 'Download Report',
    },
    outputLangLabel: 'SEO Output Language',
    upload: {
      title: 'Upload YouTube Short',
      subtitle: 'Upload directly from Android Gallery or desktop. Analyzed with free-tier Gemini multimodal AI.',
      dropzoneTitle: 'Drop your video here or choose from device',
      dropzoneSubtitle: 'MP4, MOV, WebM, MKV, 3GP · Up to 40 MB (Free Tier safe limit)',
      browseButton: 'Select Video',
      replaceButton: 'Replace Video',
      deleteButton: 'Remove',
      analyzeButton: 'Analyze Video with Free AI',
      analyzingButton: 'Analyzing Video...',
      fileName: 'File',
      fileSize: 'Size',
      duration: 'Duration',
      format: 'Format',
      freeLimitNote: 'Strict zero-cost mode: runs exclusively on free-tier Gemini models. No billing required.',
      progressUploading: 'Uploading video to server...',
      progressProcessing: 'Gemini Free Tier is watching scenes, dialogue, audio, and pacing...',
      progressFinalizing: 'Structuring SEO metadata, missing-part checks, and editing plan...',
    },
    youtube: {
      title: 'Analyze via YouTube Shorts Link',
      subtitle: 'Paste a public YouTube Shorts or Watch URL. Uses official oEmbed metadata and supported Gemini URL ingestion.',
      inputPlaceholder: 'https://www.youtube.com/shorts/VIDEO_ID',
      inspectButton: 'Validate Link',
      inspectingButton: 'Validating...',
      analyzeButton: 'Analyze Public Video',
      analyzingButton: 'Analyzing YouTube Video...',
      supportedFormats: 'Supported: youtube.com/shorts/ID · youtube.com/watch?v=ID · youtu.be/ID',
      officialNotice: 'We never scrape YouTube or bypass restrictions. If direct access is unavailable for a video, you can upload the MP4/MOV file directly.',
      switchToUpload: 'Upload Video File Instead',
      channelLabel: 'Channel',
      videoIdLabel: 'Video ID',
      formatLabel: 'Link Type',
      shortFormat: 'YouTube Short',
      standardFormat: 'YouTube Video',
    },
    emptyAnalysis: {
      title: 'No video analyzed yet',
      subtitle: 'Upload a video from your device or validate a public YouTube Shorts URL to unlock full scene analysis, SEO, thumbnails, and editing suggestions.',
      goUpload: 'Upload Video',
      goYoutube: 'Use YouTube Link',
    },
    analysis: {
      title: 'Complete Video Analysis',
      category: 'Category',
      topic: 'Topic',
      summary: 'Story Summary',
      storyArc: 'Narrative Structure',
      beginning: 'Beginning',
      middle: 'Middle',
      ending: 'Ending',
      dialogue: 'Spoken Dialogue Transcript',
      voiceAudio: 'Voice & Audio Delivery',
      bgMusic: 'Background Music',
      captionsDetected: 'On-Screen Captions Detected',
      importantMoments: 'Key Moments',
      sceneBreakdown: 'Scene-by-Scene Breakdown',
      visual: 'Visual',
      spoken: 'Dialogue',
      audio: 'Audio & Music',
      caption: 'On-Screen Text',
    },
    seo: {
      title: 'Automatic SEO Generator',
      subtitle: 'Search-optimized titles, description, tags, hashtags, and engagement copy tailored to your Short.',
      recommendedTitle: 'Best Recommended Title',
      fiveTitles: '5 SEO Title Options',
      description: 'SEO Description',
      hashtags: 'Hashtags (15–20)',
      tags: 'YouTube Tags',
      keywords: 'Focus Keywords',
      targetAudience: 'Target Audience',
      pinnedComment: 'Suggested Pinned Comment',
      searchNotes: 'Search-Friendly Metadata Strategy',
      copy: 'Copy',
      copied: 'Copied',
      copyAll: 'Copy All',
    },
    thumbnails: {
      title: '9:16 Thumbnail Designer',
      subtitle: '3 vertical 1080×1920 thumbnail designs rendered locally in your browser using HTML5 Canvas — 100% zero cost.',
      zeroCostNote: 'Zero-cost Canvas rendering with instant PNG/JPG export, live Hindi/Urdu/English editing, and ready-to-use AI prompts.',
      regenerate: 'Shuffle Styles',
      downloadPng: 'Download PNG',
      downloadJpg: 'Download JPG',
      headlineLabel: 'Headline',
      subheadlineLabel: 'Subheadline',
      accentLabel: 'Template Theme',
      frameSourceLabel: 'Background Source',
      useVideoFrame: 'Video Frame',
      useStudioBackdrop: 'Studio Gradient',
      promptTitle: 'AI Image Generation Prompt (Optional External Use)',
      copyPrompt: 'Copy Prompt',
      designLabel: 'Design',
    },
    missing: {
      title: 'Missing Parts & Continuity Detector',
      subtitle: 'Detects abrupt cuts, incomplete dialogue, missing captions, audio gaps, and missing hooks or endings.',
      continuitySummary: 'Continuity Overview',
      noIssues: 'No major continuity gaps or missing parts were detected in this Short.',
      problem: 'Problem Detected',
      correction: 'Suggested Correction',
      replacementScene: 'Suggested Replacement Scene',
      visualPrompt: 'AI Visual Generation Prompt',
      copyPrompt: 'Copy Prompt',
    },
    editing: {
      title: 'Video Improvement & Editing Plan',
      subtitle: 'Actionable hook rewrites, retention fixes, caption polish, SFX timestamps, and transition upgrades.',
      openingHook: 'Stronger Opening Hook (0–3s)',
      betterEnding: 'Better Ending & Loop CTA',
      retentionTips: 'Viewer Retention Improvements',
      captionTips: 'Caption & Subtitle Improvements',
      editingChecklist: 'Editing & Pacing Suggestions',
      soundEffects: 'Recommended Sound Effects',
      transitions: 'Scene Transition Upgrades',
    },
    report: {
      title: 'Export Complete SEO Report',
      subtitle: 'Download your full video analysis, SEO pack, continuity report, and editing guide in one click.',
      downloadMd: 'Download Markdown (.md)',
      downloadTxt: 'Download Text (.txt)',
      downloadJson: 'Download JSON (.json)',
      copyFullReport: 'Copy Full Report',
      projectSummary: 'Report Summary',
      source: 'Source',
      model: 'Free AI Model',
      language: 'SEO Language',
      generatedAt: 'Analyzed At',
    },
    watermark: {
      title: 'My Logo / Watermark',
      subtitle: 'Burn a crisp, transparent deenwithiqbal watermark into your full video and export a high-quality MP4.',
      insertButton: 'Insert My Logo',
      insertedBadge: 'Logo Active',
      enableLabel: 'Include Watermark in Export',
      enableHint: 'Turn off to export the clean original MP4 without watermark.',
      positionLabel: 'Corner Position',
      positions: {
        'bottom-right': 'Bottom-Right',
        'bottom-left': 'Bottom-Left',
        'top-right': 'Top-Right',
        'top-left': 'Top-Left',
      },
      sizeLabel: 'Logo Size',
      opacityLabel: 'Opacity',
      resetButton: 'Reset Default',
      exportButton: 'Export Watermarked MP4',
      exportCleanButton: 'Export Clean MP4',
      exportingButton: 'Rendering MP4...',
      downloadButton: 'Download MP4',
      exportReadyTitle: 'Watermarked MP4 Ready',
      exportReadySubtitle: 'Rendered with FFmpeg preserving video clarity and original audio.',
      selectVideoTitle: 'Select a video to add your logo',
      selectVideoSubtitle: 'MP4, MOV, WebM, MKV, 3GP · Works smoothly on Android mobile & desktop',
      chooseVideoButton: 'Select Video',
      replaceVideoButton: 'Replace',
      removeVideoButton: 'Remove',
      fullDurationNote: 'Visible across 100% of video duration · Real FFmpeg MP4 export',
      progressUploading: 'Uploading video chunks to FFmpeg studio...',
      progressRendering: 'Compositing transparent deenwithiqbal watermark onto video...',
      brandLabel: 'Brand Watermark',
    },
  },
  hi: {
    appName: 'SUPER EDIT',
    tagline: 'AI Video & Shorts Studio',
    zeroCostBadge: 'फ्री टियर · ज़ीरो-कॉस्ट मोड',
    newProject: 'नया प्रोजेक्ट',
    history: 'सेव किए गए प्रोजेक्ट',
    noHistory: 'अभी कोई सेव किया गया विश्लेषण नहीं है। नया वीडियो या लिंक एनालाइज़ करें।',
    deleteHistory: 'हटाएं',
    testApi: 'फ्री API टेस्ट करें',
    testingApi: 'जांच हो रही है...',
    tabs: {
      upload: 'वीडियो अपलोड',
      youtube: 'YouTube लिंक',
      watermark: 'मेरा लोगो',
      analysis: 'वीडियो विश्लेषण',
      seo: 'SEO जनरेटर',
      thumbnails: 'थंबनेल',
      missing: 'मिसिंग पार्ट्स',
      editing: 'एडिटिंग सुझाव',
      report: 'रिपोर्ट डाउनलोड',
    },
    outputLangLabel: 'SEO आउटपुट भाषा',
    upload: {
      title: 'YouTube Short अपलोड करें',
      subtitle: 'Android गैलरी या कंप्यूटर से सीधे वीडियो अपलोड करें। फ्री Gemini मल्टीमॉडल AI से पूरा विश्लेषण पाएं।',
      dropzoneTitle: 'वीडियो यहां ड्रॉप करें या डिवाइस से चुनें',
      dropzoneSubtitle: 'MP4, MOV, WebM, MKV, 3GP · अधिकतम 40 MB (फ्री टियर सुरक्षित सीमा)',
      browseButton: 'वीडियो चुनें',
      replaceButton: 'वीडियो बदलें',
      deleteButton: 'हटाएं',
      analyzeButton: 'फ्री AI से विश्लेषण शुरू करें',
      analyzingButton: 'विश्लेषण जारी है...',
      fileName: 'फ़ाइल',
      fileSize: 'साइज़',
      duration: 'अवधि',
      format: 'फ़ॉर्मेट',
      freeLimitNote: 'सख्त ज़ीरो-कॉस्ट मोड: केवल फ्री-टियर Gemini मॉडल का उपयोग होता है। कोई बिलिंग आवश्यक नहीं।',
      progressUploading: 'वीडियो सर्वर पर अपलोड हो रहा है...',
      progressProcessing: 'Gemini फ्री टियर हर सीन, संवाद, ऑडियो और गति को समझ रहा है...',
      progressFinalizing: 'SEO मेटाडेटा, मिसिंग पार्ट्स और एडिटिंग प्लान तैयार हो रहा है...',
    },
    youtube: {
      title: 'YouTube Shorts लिंक से विश्लेषण',
      subtitle: 'पब्लिक YouTube Shorts या Watch लिंक पेस्ट करें। आधिकारिक oEmbed और समर्थित Gemini URL इनजेशन का उपयोग।',
      inputPlaceholder: 'https://www.youtube.com/shorts/VIDEO_ID',
      inspectButton: 'लिंक जांचें',
      inspectingButton: 'जांच जारी...',
      analyzeButton: 'पब्लिक वीडियो एनालाइज़ करें',
      analyzingButton: 'YouTube वीडियो का विश्लेषण जारी...',
      supportedFormats: 'समर्थित: youtube.com/shorts/ID · youtube.com/watch?v=ID · youtu.be/ID',
      officialNotice: 'हम कभी YouTube स्क्रैप नहीं करते। यदि किसी वीडियो का सीधा एक्सेस उपलब्ध नहीं है, तो कृपया वीडियो फ़ाइल अपलोड करें।',
      switchToUpload: 'इसके बजाय वीडियो अपलोड करें',
      channelLabel: 'चैनल',
      videoIdLabel: 'वीडियो ID',
      formatLabel: 'लिंक प्रकार',
      shortFormat: 'YouTube Short',
      standardFormat: 'YouTube वीडियो',
    },
    emptyAnalysis: {
      title: 'अभी कोई वीडियो एनालाइज़ नहीं हुआ',
      subtitle: 'पूरे सीन विश्लेषण, SEO, थंबनेल और एडिटिंग सुझाव देखने के लिए वीडियो अपलोड करें या YouTube लिंक डालें।',
      goUpload: 'वीडियो अपलोड करें',
      goYoutube: 'YouTube लिंक डालें',
    },
    analysis: {
      title: 'संपूर्ण वीडियो विश्लेषण',
      category: 'श्रेणी',
      topic: 'विषय',
      summary: 'कहानी का सारांश',
      storyArc: 'कहानी की संरचना',
      beginning: 'शुरुआत',
      middle: 'मध्य भाग',
      ending: 'अंत',
      dialogue: 'बोले गए संवाद (ट्रांसक्रिप्ट)',
      voiceAudio: 'आवाज़ और ऑडियो शैली',
      bgMusic: 'बैकग्राउंड म्यूज़िक',
      captionsDetected: 'स्क्रीन पर दिखे कैप्शन',
      importantMoments: 'प्रमुख पल',
      sceneBreakdown: 'हर सीन का विवरण',
      visual: 'दृश्य',
      spoken: 'संवाद',
      audio: 'ऑडियो व म्यूज़िक',
      caption: 'स्क्रीन टेक्स्ट',
    },
    seo: {
      title: 'ऑटोमैटिक SEO जनरेटर',
      subtitle: 'आपके Short के लिए सर्च-फ्रेंडली टाइटल, डिस्क्रिप्शन, हैशटैग, टैग और पिन्ड कमेंट।',
      recommendedTitle: 'सबसे बेहतर टाइटल',
      fiveTitles: '5 SEO टाइटल विकल्प',
      description: 'SEO डिस्क्रिप्शन',
      hashtags: 'हैशटैग (15–20)',
      tags: 'YouTube टैग्स',
      keywords: 'मुख्य कीवर्ड्स',
      targetAudience: 'टारगेट ऑडियंस',
      pinnedComment: 'सुझाया गया पिन्ड कमेंट',
      searchNotes: 'सर्च मेटाडेटा रणनीति',
      copy: 'कॉपी करें',
      copied: 'कॉपी हो गया',
      copyAll: 'सभी कॉपी करें',
    },
    thumbnails: {
      title: '9:16 थंबनेल डिज़ाइनर',
      subtitle: 'ब्राउज़र Canvas और फ्री टेम्प्लेट्स से बने 3 वर्टिकल 1080×1920 थंबनेल — 100% ज़ीरो कॉस्ट।',
      zeroCostNote: 'तुरंत PNG/JPG डाउनलोड, हिंदी/उर्दू/अंग्रेज़ी टेक्स्ट एडिटिंग और AI इमेज प्रॉम्प्ट के साथ।',
      regenerate: 'स्टाइल बदलें',
      downloadPng: 'PNG डाउनलोड',
      downloadJpg: 'JPG डाउनलोड',
      headlineLabel: 'मुख्य हेडलाइन',
      subheadlineLabel: 'सब-हेडलाइन',
      accentLabel: 'टेम्प्लेट थीम',
      frameSourceLabel: 'बैकग्राउंड स्रोत',
      useVideoFrame: 'वीडियो फ़्रेम',
      useStudioBackdrop: 'स्टूडियो बैकड्रॉप',
      promptTitle: 'AI इमेज जनरेशन प्रॉम्प्ट (वैकल्पिक बाहरी उपयोग)',
      copyPrompt: 'प्रॉम्प्ट कॉपी करें',
      designLabel: 'डिज़ाइन',
    },
    missing: {
      title: 'मिसिंग पार्ट्स और कंटिन्यूटी डिटेक्टर',
      subtitle: 'अचानक कट्स, अधूरे संवाद, छूटे कैप्शन, ऑडियो रुकावट और गायब इंट्रो/एंडिंग की पहचान।',
      continuitySummary: 'कंटिन्यूटी सारांश',
      noIssues: 'इस वीडियो में कोई बड़ी कंटिन्यूटी समस्या या मिसिंग सीन नहीं मिला।',
      problem: 'पहचानी गई समस्या',
      correction: 'सुझाया गया सुधार',
      replacementScene: 'वैकल्पिक सीन सुझाव',
      visualPrompt: 'AI विज़ुअल प्रॉम्प्ट',
      copyPrompt: 'प्रॉम्प्ट कॉपी करें',
    },
    editing: {
      title: 'वीडियो सुधार और एडिटिंग प्लान',
      subtitle: 'बेहतर ओपनिंग हुक, रिटेंशन टिप्स, कैप्शन सुधार, साउंड इफेक्ट्स और सीन ट्रांज़िशन।',
      openingHook: 'दमदार ओपनिंग हुक (0–3 सेकंड)',
      betterEnding: 'बेहतर एंडिंग और लूप CTA',
      retentionTips: 'व्यूअर रिटेंशन सुधार',
      captionTips: 'कैप्शन और सबटाइटल सुधार',
      editingChecklist: 'एडिटिंग और पेसिंग सुझाव',
      soundEffects: 'सुझाए गए साउंड इफेक्ट्स',
      transitions: 'सीन ट्रांज़िशन सुझाव',
    },
    report: {
      title: 'पूरी SEO रिपोर्ट डाउनलोड करें',
      subtitle: 'पूरा वीडियो विश्लेषण, SEO पैक, मिसिंग पार्ट्स और एडिटिंग प्लान एक क्लिक में सेव करें।',
      downloadMd: 'Markdown डाउनलोड (.md)',
      downloadTxt: 'टेक्स्ट डाउनलोड (.txt)',
      downloadJson: 'JSON डाउनलोड (.json)',
      copyFullReport: 'पूरी रिपोर्ट कॉपी करें',
      projectSummary: 'रिपोर्ट सारांश',
      source: 'स्रोत',
      model: 'फ्री AI मॉडल',
      language: 'SEO भाषा',
      generatedAt: 'विश्लेषण समय',
    },
    watermark: {
      title: 'मेरा लोगो / वॉटरमार्क',
      subtitle: 'अपने वीडियो में साफ, पारदर्शी deenwithiqbal वॉटरमार्क जोड़ें और उच्च गुणवत्ता वाला MP4 एक्सपोर्ट करें।',
      insertButton: 'Insert My Logo',
      insertedBadge: 'लोगो सक्रिय',
      enableLabel: 'एक्सपोर्ट में वॉटरमार्क शामिल करें',
      enableHint: 'बिना वॉटरमार्क के साफ MP4 एक्सपोर्ट करने के लिए बंद करें।',
      positionLabel: 'कोने की स्थिति',
      positions: {
        'bottom-right': 'नीचे-दाएं',
        'bottom-left': 'नीचे-बाएं',
        'top-right': 'ऊपर-दाएं',
        'top-left': 'ऊपर-बाएं',
      },
      sizeLabel: 'लोगो साइज़',
      opacityLabel: 'पारदर्शिता (Opacity)',
      resetButton: 'डिफ़ॉल्ट रीसेट',
      exportButton: 'वॉटरमार्क MP4 एक्सपोर्ट करें',
      exportCleanButton: 'क्लीन MP4 एक्सपोर्ट करें',
      exportingButton: 'MP4 रेंडर हो रहा है...',
      downloadButton: 'MP4 डाउनलोड करें',
      exportReadyTitle: 'वॉटरमार्क MP4 तैयार है',
      exportReadySubtitle: 'FFmpeg द्वारा असली वीडियो क्वालिटी और ऑडियो के साथ तैयार किया गया।',
      selectVideoTitle: 'लोगो जोड़ने के लिए वीडियो चुनें',
      selectVideoSubtitle: 'MP4, MOV, WebM, MKV, 3GP · Android मोबाइल और कंप्यूटर दोनों पर काम करता है',
      chooseVideoButton: 'वीडियो चुनें',
      replaceVideoButton: 'बदलें',
      removeVideoButton: 'हटाएं',
      fullDurationNote: 'पूरे वीडियो में लगातार दिखाई देगा · असली FFmpeg MP4 प्रोसेसिंग',
      progressUploading: 'वीडियो FFmpeg स्टूडियो पर अपलोड हो रहा है...',
      progressRendering: 'वीडियो पर पारदर्शी deenwithiqbal वॉटरमार्क रेंडर हो रहा है...',
      brandLabel: 'ब्रांड वॉटरमार्क',
    },
  },
};
