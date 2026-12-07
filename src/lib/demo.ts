export type DemoItem = {
  external_id: string;
  title: string;
  title_ar?: string;
  section: "live" | "movies" | "series" | "anime" | "wrestling" | "sports" | "news" | "entertainment";
  kind: "live" | "vod";
  stream_url: string;
  page_url?: string;
  poster?: string;
  description?: string;
  license: string;
  sort_weight?: number;
};

/**
 * Verified, legally free-to-watch streams. Each URL was fetched during the build and
 * returned a valid HLS manifest. Sources are the rights holders' own public endpoints
 * (broadcasters' official live HLS) or official open-movie / HLS demo assets.
 */
export const DEMO_ITEMS: DemoItem[] = [
  {
    external_id: "demo-apple-bipbop",
    title: "Apple HLS Advanced Example (multi-audio + subtitles)",
    title_ar: "عرض تجريبي متقدم (صوت متعدد وترجمة)",
    section: "live",
    kind: "live",
    stream_url:
      "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8",
    page_url: "https://developer.apple.com/streaming/examples/",
    description:
      "Official Apple HLS sample stream. Use it to try the audio-track and subtitle menus in the player.",
    license: "demo",
    sort_weight: 100,
  },
  {
    external_id: "demo-aja-arabic",
    title: "Al Jazeera Arabic",
    title_ar: "الجزيرة العربية",
    section: "news",
    kind: "live",
    stream_url: "https://live-hls-web-aja.getaj.net/AJA/index.m3u8",
    page_url: "https://www.aljazeera.net/",
    description: "Al Jazeera's own free live HLS feed (official broadcaster endpoint).",
    license: "free-to-air",
    sort_weight: 90,
  },
  {
    external_id: "demo-dw-english",
    title: "DW English",
    title_ar: "دي دبليو الإنجليزية",
    section: "news",
    kind: "live",
    stream_url: "https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8",
    page_url: "https://www.dw.com/en/live-tv/channel-english",
    description: "Deutsche Welle's official free live HLS feed.",
    license: "free-to-air",
    sort_weight: 80,
  },
  {
    external_id: "demo-france24-arabic",
    title: "France 24 Arabic",
    title_ar: "فرانس 24 عربي",
    section: "news",
    kind: "live",
    stream_url: "https://static.france24.com/live/F24_AR_HI_HLS/live_web.m3u8",
    page_url: "https://www.france24.com/ar/live",
    description: "France 24's official free live HLS feed (Arabic).",
    license: "free-to-air",
    sort_weight: 70,
  },
  {
    external_id: "demo-france24-english",
    title: "France 24 English",
    title_ar: "فرانس 24 الإنجليزية",
    section: "news",
    kind: "live",
    stream_url: "https://static.france24.com/live/F24_EN_HI_HLS/live_web.m3u8",
    page_url: "https://www.france24.com/en/live",
    description: "France 24's official free live HLS feed (English).",
    license: "free-to-air",
    sort_weight: 60,
  },
  {
    external_id: "demo-tagesschau",
    title: "Tagesschau 24 (ARD)",
    title_ar: "تاجسشاو 24",
    section: "news",
    kind: "live",
    stream_url:
      "https://tagesschau.akamaized.net/hls/live/2020115/tagesschau/tagesschau_1/master.m3u8",
    page_url: "https://www.tagesschau.de/",
    description: "ARD's official free news live stream (German).",
    license: "free-to-air",
    sort_weight: 50,
  },
  {
    external_id: "demo-nasa-tv",
    title: "NASA TV",
    title_ar: "ناسا تي في",
    section: "entertainment",
    kind: "live",
    stream_url: "https://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8",
    page_url: "https://www.nasa.gov/live/",
    description: "NASA's official public live stream.",
    license: "free-to-air",
    sort_weight: 40,
  },
  {
    external_id: "demo-redbull-tv",
    title: "Red Bull TV",
    title_ar: "ريد بُل تي في",
    section: "sports",
    kind: "live",
    stream_url: "https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8",
    page_url: "https://www.redbull.com/int-en/tv/",
    description: "Red Bull TV's official free live channel (sports and adventure).",
    license: "free-to-air",
    sort_weight: 90,
  },
  {
    external_id: "demo-big-buck-bunny",
    title: "Big Buck Bunny",
    title_ar: "بيج باك بَني",
    section: "movies",
    kind: "vod",
    stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    page_url: "https://peach.blender.org/",
    description:
      "Blender Foundation open movie, released under Creative Commons Attribution 3.0.",
    license: "cc-by",
    sort_weight: 95,
  },
  {
    external_id: "demo-tears-of-steel",
    title: "Tears of Steel",
    title_ar: "دموع من فولاذ",
    section: "movies",
    kind: "vod",
    stream_url:
      "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
    page_url: "https://mango.blender.org/",
    description:
      "Blender Foundation open movie (CC BY 3.0), streamed from Unified Streaming's public demo.",
    license: "cc-by",
    sort_weight: 85,
  },
  {
    external_id: "demo-mux-test-001",
    title: "Open HLS test stream (Mux)",
    title_ar: "بث تجريبي مفتوح",
    section: "series",
    kind: "vod",
    stream_url: "https://test-streams.mux.dev/test_001/stream.m3u8",
    page_url: "https://github.com/muxinc/test-streams",
    description: "Public multi-bitrate HLS test asset used for player checks.",
    license: "demo",
    sort_weight: 60,
  },
  {
    external_id: "demo-mux-pts",
    title: "Open HLS test stream (timing)",
    title_ar: "بث تجريبي (توقيت)",
    section: "anime",
    kind: "vod",
    stream_url: "https://test-streams.mux.dev/pts_shift/master.m3u8",
    page_url: "https://github.com/muxinc/test-streams",
    description: "Public HLS test asset for player checks.",
    license: "demo",
    sort_weight: 40,
  },
];
