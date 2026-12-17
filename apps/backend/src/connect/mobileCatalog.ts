/**
 * Mobile Connect catalog — Android-first connector inventory.
 *
 * Mobile apps are NOT desktop connectors: each entry declares how it can
 * legally/technically be driven on Android, in preference order:
 *   api      — official API/SDK (usually via the shared broker executor)
 *   intent   — Android intents / deep links / share sheets
 *   accessibility — UI automation fallback (phone_* tools), where permitted
 *   device   — Android system services (settings, dialer, camera…)
 *   restricted_official_api_only — finance/banking: official APIs with
 *              explicit approval only; NEVER accessibility automation.
 *
 * An installed app is not an API-accessible app: most entries are
 * intent/accessibility connectors. Only the Phase-1 API set that the
 * broker executor already implements reports `implemented`.
 */

export type MobileMethod = "api" | "intent" | "accessibility" | "device" | "restricted_official_api_only";

export interface MobileCatalogEntry {
  app_id: string;
  name: string;
  category: string;
  platform: "android";
  package_name: string | null;
  phase: number;
  status: "planned" | "implemented";
  execution: {
    primary: MobileMethod;
    fallback: string | null;
    restricted: boolean;
    note: string;
  };
  actions: string[];
  /** Integration providers that can serve this app (native broker,
   *  Composio, Nango). One row per app — providers overlap, UI dedupes. */
  providers?: string[];
  /** Provider with the most tools — the lane OpenSlash uses first. */
  chosenProvider?: string;
  /** Executable tool/action count of the chosen provider. */
  toolCount?: number;
  /** Per-provider tool counts (native, composio, nango). */
  toolsByProvider?: Record<string, number>;
  /** Provider-native identifiers needed to connect/execute the chosen lane. */
  providerRefs?: { composio?: string; nango?: string; nangoAuthMode?: string };
  /** Provider logo URL when the app comes from a cloud provider. */
  iconUrl?: string;
}

type Row = [name: string, pkg: string | null];

/** Connectors whose REST execution the mobile manager implements today
 * (broker token vending + direct provider API), mirroring the desktop
 * executor's implemented set. */
const PHASE1_API = new Set([
  "gmail", "google-calendar", "google-drive", "telegram", "slack", "github",
  "discord", "notion", "microsoft-outlook", "todoist", "airtable", "spotify",
]);
const PHASE2 = new Set([
  "whatsapp_business", "notion", "discord", "microsoft_outlook", "microsoft_teams", "dropbox", "onedrive",
  "trello", "zoom", "whatsapp",
]);

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function entry(category: string, phase: number, rows: Array<[string, string | null, MobileMethod?]>): MobileCatalogEntry[] {
  return rows.map(([name, pkg, method]) => {
    const id = slugify(name);
    const primary: MobileMethod =
      method ?? (category === "finance" ? "restricted_official_api_only" : category === "device_utilities" ? "device" : PHASE1_API.has(id) ? "api" : "intent");
    const implemented = PHASE1_API.has(id);
    const actions = ["open_app", "open_deep_link"];
    if (primary === "api") actions.push("execute_api", "share_text");
    else if (primary === "device") actions.push("device_action");
    else actions.push("share_text");
    if (primary !== "restricted_official_api_only") actions.push("accessibility_fallback");
    return {
      app_id: id,
      name,
      category: `mobile_${category}`,
      platform: "android",
      package_name: pkg,
      phase: implemented ? 1 : PHASE2.has(id) ? 2 : phase,
      status: implemented ? "implemented" : "planned",
      execution: {
        primary,
        fallback: primary === "api" ? "intent" : primary === "restricted_official_api_only" ? null : "accessibility",
        restricted: primary === "restricted_official_api_only",
        note:
          primary === "restricted_official_api_only"
            ? "Banking/payment app: official APIs and explicit approval only. Never automate sensitive actions via accessibility."
            : primary === "api"
              ? "Executes through the shared OpenSlash Connect broker (same account as desktop)."
              : primary === "device"
                ? "Android system service / settings intent."
                : "No public API for personal accounts: intents/deep links first, accessibility fallback where permitted.",
      },
      actions,
    };
  });
}

const R = (name: string, pkg: string | null = null, method?: MobileMethod): [string, string | null, MobileMethod?] => [name, pkg, method];

export const MOBILE_CATALOG: MobileCatalogEntry[] = [
  // A. Communication and messaging
  ...entry("communication", 2, [
    R("WhatsApp Business", "com.whatsapp.w4b"), R("WhatsApp", "com.whatsapp"), R("Telegram", "org.telegram.messenger", "api"),
    R("Instagram", "com.instagram.android"), R("Messenger", "com.facebook.orca"), R("Discord", "com.discord", "api"),
    R("Slack", "com.slack", "api"), R("Microsoft Teams", "com.microsoft.teams"), R("Google Messages", "com.google.android.apps.messaging"),
    R("Signal", "org.thoughtcrime.securesms"), R("Viber", "com.viber.voip"), R("LINE", "jp.naver.line.android"),
    R("WeChat", "com.tencent.mm"), R("KakaoTalk", "com.kakao.talk"), R("Snapchat", "com.snapchat.android"),
    R("X", "com.twitter.android"), R("Threads", "com.instagram.barcelona"), R("Reddit", "com.reddit.frontpage"),
    R("LinkedIn", "com.linkedin.android"), R("Zoom", "us.zoom.videomeetings"), R("Google Meet", "com.google.android.apps.meetings"),
    R("Microsoft Outlook", "com.microsoft.office.outlook", "api"), R("Gmail", "com.google.android.gmail", "api"),
    R("Proton Mail", "ch.protonmail.android"), R("Yahoo Mail", "com.yahoo.mobile.client.android.mail"),
    R("Element", "im.vector.app"), R("Mattermost", "com.mattermost.rn"), R("RingCentral", "com.ringcentral.android"),
    R("Telegram Business", null),
  ]),
  // B. Social media and content creation
  ...entry("social_media", 3, [
    R("YouTube", "com.google.android.youtube"), R("YouTube Studio", "com.google.android.apps.youtube.creator"),
    R("TikTok", null), R("Facebook", "com.facebook.katana"), R("Pinterest", "com.pinterest"), R("Tumblr", "com.tumblr"),
    R("Medium", "com.medium.reader"), R("Substack", null), R("Canva", "com.canva.editor"), R("CapCut", null),
    R("Adobe Express", "com.adobe.spark.post"), R("Lightroom Mobile", "com.adobe.lrmobile"), R("Photoshop Express", "com.adobe.psmobile"),
    R("Picsart", "com.picsart.studio"), R("InShot", "com.camerasideas.instashot"), R("VN Video Editor", "com.frontrow.plus"),
    R("KineMaster", "com.nexstreaming.app.kinemasterfree"), R("Filmora", "com.wondershare.filmorago"), R("PowerDirector", "com.cyberlink.powerdirector.Droid"),
    R("Remini", "com.bigwinepot.nwdroid"), R("Snapseed", "com.niksoftware.snapseed"), R("LumaFusion", null), R("Alight Motion", "com.alightcreative.motion"),
    R("Mojo", "com.mojo"), R("Buffer", "org.buffer.android"), R("Hootsuite", "com.hootsuite.android"), R("Later", "com.later"), R("Metricool", null),
  ]),
  // C. Productivity and office
  ...entry("productivity", 2, [
    R("Microsoft Word", "com.microsoft.office.word", "api"), R("Microsoft Excel", "com.microsoft.office.excel", "api"),
    R("Microsoft PowerPoint", "com.microsoft.office.powerpoint", "api"), R("Microsoft 365", "com.microsoft.office"), R("Outlook", "com.microsoft.office.outlook", "api"),
    R("OneNote", "com.microsoft.office.onenote"), R("OneDrive", "com.microsoft.skydrive"), R("Google Docs", "com.google.android.apps.docs.editors.docs", "api"),
    R("Google Sheets", "com.google.android.apps.docs.editors.sheets", "api"), R("Google Slides", "com.google.android.apps.docs.editors.slides", "api"),
    R("Google Drive", "com.google.android.apps.docs", "api"), R("Google Calendar", "com.google.android.calendar", "api"),
    R("Google Keep", "com.google.android.keep"), R("Google Tasks", "com.google.android.apps.tasks"), R("Notion", null, "api"),
    R("Evernote", "com.evernote"), R("Obsidian", "md.obsidian"), R("Todoist", "com.todoist", "api"), R("TickTick", null),
    R("Any.do", "com.anydo"), R("Trello", "com.trello"), R("Asana", "com.asana.app"), R("ClickUp", null), R("Monday.com", "com.monday.monday"),
    R("Jira", "com.atlassian.jira"), R("Confluence", null), R("Airtable", "com.airtable.app", "api"), R("Coda", null),
    R("Dropbox", "com.dropbox.android"), R("Box", "com.box.android"), R("Zoho Workplace", null), R("WPS Office", "cn.wps.moffice_eng"), R("Adobe Acrobat", "com.adobe.reader"),
  ]),
  // D. Browsers
  ...entry("browsers", 5, [
    R("Google Chrome", "com.android.chrome"), R("Microsoft Edge", "com.microsoft.emmx"), R("Firefox", "org.mozilla.firefox"),
    R("Brave", "com.brave.browser"), R("Opera", "com.opera.browser"), R("Samsung Internet", "com.sec.android.app.sbrowser"),
    R("DuckDuckGo Browser", "com.duckduckgo.mobile.android"), R("Vivaldi", "com.vivaldi.browser"), R("Kiwi Browser", null),
    R("Arc Search", null), R("Tor Browser", "org.torproject.android"), R("Firefox Focus", "org.mozilla.focus"),
  ]),
  // E. AI
  ...entry("ai", 3, [
    R("ChatGPT", "com.openai.chatgpt"), R("Claude", "com.anthropic.claude"), R("Gemini", "com.google.android.apps.bard"),
    R("Microsoft Copilot", "com.microsoft.copilot"), R("Perplexity", null), R("Grok", null), R("DeepSeek", null), R("Poe", "com.quora.poe"),
    R("Character.AI", null), R("Pi", null), R("Replika", "ai.replika.app"), R("NotebookLM", null), R("Mistral Le Chat", null),
    R("Meta AI", null), R("Hugging Face", null), R("ElevenLabs", null), R("Suno", null), R("Udio", null), R("Runway", null), R("HeyGen", null), R("Synthesia", null),
  ]),
  // F. Cloud storage and file management
  ...entry("file_storage", 2, [
    R("Google Drive", "com.google.android.apps.docs", "api"), R("Dropbox", "com.dropbox.android"), R("OneDrive", "com.microsoft.skydrive"),
    R("Box", "com.box.android"), R("MEGA", "mega.privacy.android.app"), R("pCloud", "com.pcloud.networking.public"),
    R("Nextcloud", "com.nextcloud.client"), R("Proton Drive", "me.proton.drive.android"), R("Synology Drive", "com.synology.dsdrive"),
    R("QNAP", null), R("Solid Explorer", "pl.solidexplorer2"), R("CX File Explorer", "com.vancantech.cx"), R("Files by Google", "com.google.android.apps.nbu.files"),
    R("Samsung My Files", "com.sec.android.app.myfiles"), R("Total Commander", "com.ghisler.android.TotalCommander"), R("X-plore File Manager", "com.lonelycatgames.Xplore"),
  ]),
  // G. Finance (restricted)
  ...entry("finance", 3, [
    R("Google Pay", "com.google.android.apps.nbu.paisa.user"), R("PhonePe", "com.phonepe.app"), R("Paytm", "net.one97.paytm"),
    R("Amazon Pay", "com.amazon.mshop.android.shopping"), R("BHIM", "in.org.npci.upi"), R("CRED", null), R("Razorpay", "com.razorpay"),
    R("PayPal", "com.paypal.android.p2pmobile"), R("Wise", "com.transferwise.android"), R("Revolut", "com.revolut.revolut"),
    R("Stripe Dashboard", null), R("Jupiter", null), R("Fi Money", null), R("Groww", "com.nextbillion.groww"), R("Zerodha Kite", "com.zerodha.kite"),
    R("Upstox", null), R("Angel One", "com.angelbroking", "restricted_official_api_only"), R("Dhan", null),
    R("ICICI iMobile", "com.csam.icici"), R("HDFC Bank", "com.hdfcbank"), R("SBI YONO", "com.sbi.lotus"), R("Axis Mobile", "com.axis.mobile"), R("Kotak Mobile Banking", "com.kotak.mobile"),
    R("Binance", "com.binance.dev"), R("Coinbase", "com.coinbase.android"), R("Kraken", null), R("TradingView", "com.tradingview.tradingviewapp"),
  ]),
  // H. Shopping
  ...entry("shopping", 3, [
    R("Amazon", "com.amazon.mshop.android.shopping"), R("Flipkart", "com.flipkart.android"), R("Myntra", "com.myntra.android"),
    R("Meesho", null), R("Ajio", "com.ril.ajio"), R("Nykaa", "com.fsn.nykaa"), R("Tata CLiQ", null), R("JioMart", "com.jiomart.customer"),
    R("Blinkit", null), R("Zepto", null), R("Swiggy", "in.swiggy.android"), R("Zomato", "com.application.zomato"), R("BigBasket", "com.bigbasket.mobilepay"),
    R("Instamart", null), R("eBay", "com.ebay.mobile"), R("Etsy", "com.etsy.android"), R("Shopify", null), R("WooCommerce", null),
    R("IKEA", null), R("Nike", "com.nike.omega"), R("Adidas", "com.adidas.app"), R("Decathlon", "com.decathlonapp.android"),
  ]),
  // I. Travel and maps
  ...entry("travel", 3, [
    R("Google Maps", "com.google.android.apps.maps"), R("Waze", "com.waze"), R("Apple Maps", null), R("HERE WeGo", "com.here.app.maps"),
    R("Mapbox", null), R("Uber", "com.ubercab"), R("Ola", "com.olacabs.customer"), R("Rapido", null), R("Google Travel", null),
    R("Booking.com", "com.booking"), R("Airbnb", "com.airbnb.android"), R("MakeMyTrip", "in.makemytrip"), R("Goibibo", "com.goibibo"),
    R("Cleartrip", "com.cleartrip.android"), R("Ixigo", null), R("IRCTC Rail Connect", "com.lr.fare"),
    R("redBus", "in.redbus.android"), R("AbhiBus", null), R("Skyscanner", "net.skyscanner.android.main"), R("Trip.com", "ctrip.android.view"),
    R("IndiGo", null), R("Air India", "com.airindia.travelmate"), R("Uber Eats", "com.ubercab.eats"),
  ]),
  // J. Health and fitness
  ...entry("health_fitness", 4, [
    R("Google Fit", "com.google.android.apps.fitness"), R("Samsung Health", "com.sec.android.app.shealth"), R("Fitbit", "com.fitbit.FitbitMobile"),
    R("Garmin Connect", "com.garmin.android.apps.connectmobile"), R("Strava", "com.strava"), R("Nike Run Club", "com.nike.plusgps"),
    R("Adidas Running", "com.runtastic.android.pro"), R("MyFitnessPal", "com.myfitnesspal.android"), R("HealthifyMe", "com.healthifyme.app"),
    R("Cult.fit", null), R("Apple Health", null), R("Oura", "com.ouraring.oura"), R("WHOOP", "com.whoop.android"),
    R("Sleep Cycle", "com.northcube.sleepcycle"), R("Headspace", "com.headspace.android"), R("Calm", "com.calm.android"), R("Flo", "org.iggymedia.periodtracker"),
    R("Practo", "com.practo.fitness"), R("Tata 1mg", null), R("Apollo 24/7", null), R("Netmeds", "com.netmeds.app"),
  ]),
  // K. Education
  ...entry("education", 3, [
    R("Google Classroom", "com.google.android.apps.classroom"), R("Moodle", "com.moodle.moodlemobile"), R("Canvas Student", "com.instructure.candroid"),
    R("Blackboard", "blackboard.mobile"), R("Coursera", "org.coursera.android"), R("Udemy", "com.udemy.android"), R("edX", "org.edx.mobile"),
    R("Khan Academy", null), R("Duolingo", "com.duolingo"), R("Quizlet", null), R("AnkiDroid", "com.ichi2.anki"), R("Photomath", null),
    R("Wolfram Alpha", "com.wolfram.android.alpha"), R("Brilliant", "org.brilliant.android"), R("BYJU'S", "com.byjus.classes"), R("Unacademy", "com.unacademy"),
    R("Physics Wallah", "com.pw.physicswallah"), R("Vedantu", "com.vedantu.studentapp"), R("Chegg", null), R("Notion", null, "api"), R("Microsoft Teams Education", "com.microsoft.teams"),
  ]),
  // L. Developer tools
  ...entry("developer_tools", 4, [
    R("GitHub", "com.github.android", "api"), R("GitLab", null), R("Replit", null), R("Termux", "com.termux"), R("Acode", null),
    R("Spck Editor", null), R("Dcoder", "com.paveldubov.pdccd"), R("Pydroid 3", "ru.iiec.pydroid3"), R("Termius", null),
    R("JuiceSSH", "com.sonelli.juicessh"), R("ConnectBot", "org.connectbot"), R("AndFTP", "org.andftp"), R("Postman", null),
    R("Firebase Console", null), R("AWS Console", "com.amazon.aws.mobile.console"), R("Azure", null), R("Google Cloud Console", null),
    R("DigitalOcean", null), R("Vercel", null), R("Netlify", null), R("Railway", null), R("Render", null), R("Cloudflare", "com.cloudflare.one"), R("Grafana", null), R("Datadog", null),
  ]),
  // M. Smart home
  ...entry("smart_home", 4, [
    R("Google Home", "com.google.android.apps.chromecast.app"), R("Amazon Alexa", null), R("Apple Home", null),
    R("Samsung SmartThings", "com.samsung.android.smartthings"), R("Home Assistant", "io.home.slickstable"), R("Tuya Smart", "com.tuya.smartlife"),
    R("Smart Life", "com.tuya.smartlife"), R("Philips Hue", "com.philips.lighting.hue2"), R("Xiaomi Home", "com.xiaomi.smarthome"),
    R("Aqara", "com.lumiunited.aqarahome"), R("TP-Link Tapo", null), R("TP-Link Kasa", "com.tplink.kasa"), R("eWeLink", "com.coolkit"),
    R("Ring", "com.ringapp"), R("Arlo", "netgear.arlo.android"), R("Eufy", "com.oceanwing.battery.cam"), R("August", null), R("Ecobee", null), R("Homey", "com.athom.homey"),
  ]),
  // N. Music and entertainment
  ...entry("music_entertainment", 5, [
    R("Spotify", "com.spotify.music", "api"), R("YouTube Music", "com.google.android.apps.youtube.music"), R("Apple Music", "com.apple.android.music"),
    R("Amazon Music", "com.amazon.mp3"), R("SoundCloud", "com.soundcloud.android"), R("Deezer", "deezer.android.app"), R("Tidal", "com.aspiro.tidal"),
    R("Pocket Casts", null), R("Audible", "com.audible.application"), R("Amazon Kindle", "com.amazon.kindle"), R("Google Play Books", "com.google.android.apps.books"),
    R("Netflix", "com.netflix.mediaclient"), R("Prime Video", "com.amazon.avod.thirdpartyclient"), R("Disney+", "com.disney.disneyplus"),
    R("JioHotstar", "in.startv.hotstar"), R("Sony LIV", "com.sonyliv"), R("Zee5", "com.greyedge.z5"), R("Crunchyroll", "com.crunchyroll.crunchyroid"),
    R("Plex", "com.plexapp.android"), R("Jellyfin", "org.jellyfin.mobile"),
  ]),
  // O. Device utilities / system (device-native actions)
  ...entry("device_utilities", 4, [
    R("Android Settings", "com.android.settings", "device"), R("Bluetooth Settings", null, "device"), R("Wi-Fi Settings", null, "device"),
    R("Location Settings", null, "device"), R("Notification Settings", null, "device"), R("Contacts", "com.google.android.contacts", "device"),
    R("Phone Dialer", "com.google.android.dialer", "device"), R("SMS", "com.google.android.apps.messaging", "device"),
    R("Camera", null, "device"), R("Gallery Photos", "com.google.android.apps.photos", "device"), R("Clock", "com.google.android.deskclock", "device"),
    R("Alarm", null, "device"), R("Calendar Device", "com.google.android.calendar", "device"), R("Calculator", "com.google.android.calculator", "device"),
    R("Files", "com.google.android.documentsui", "device"), R("Downloads", null, "device"), R("Clipboard", null, "device"),
    R("Screen Recorder", null, "device"), R("Screenshot", null, "device"), R("Battery Settings", null, "device"),
    R("App Management", null, "device"), R("Accessibility Settings", null, "device"), R("Share Sheet", null, "device"),
    R("Print Services", null, "device"), R("NFC", null, "device"), R("Quick Settings", null, "device"), R("Android Auto", null, "device"),
  ]),
];

const IMPLEMENTED_DESKTOP_IDS = new Set(["gmail", "google_calendar", "google_drive", "telegram", "slack", "github", "discord", "notion", "microsoft-outlook", "todoist", "airtable", "spotify"]);

/**
 * Provider lane for mobile connect/execute. Hosted lanes (Composio, Nango) are
 * always preferred over the app's native OAuth lane so a link never starts the
 * unverified native Google project; native is only chosen when no hosted lane
 * exists. Inside the hosted set the lane with the most tools wins, ties go to
 * Composio, then Nango.
 */
export function pickChosenProvider(toolsByProvider: Record<string, number>, order: string[] = []): string {
  const rank: Record<string, number> = { composio: 3, nango: 2, native: 1 };
  const all = order.length > 0 ? order : Object.keys(toolsByProvider);
  const hosted = all.filter((lane) => lane !== "native");
  const lanes = hosted.length > 0 ? hosted : all;
  return [...lanes].sort((a, b) => {
    const diff = (toolsByProvider[b] ?? 0) - (toolsByProvider[a] ?? 0);
    if (diff !== 0) return diff;
    return (rank[b] ?? 0) - (rank[a] ?? 0);
  })[0] ?? "native";
}

/** Attach provider coverage from the merged cloud catalog: every app keeps
 *  ONE row; providers[] lists every lane; the lane with the most tools is
 *  chosen for connect/execute. */
export function withProviderCoverage(
  entries: MobileCatalogEntry[],
  opts: {
    composio: boolean;
    nango: boolean;
    toolCounts: Map<string, number>;
    cloud?: Map<string, { providers: string[]; toolsByProvider: Record<string, number>; composioSlug?: string; nangoProvider?: string; nangoAuthMode?: string; icon?: string }>;
  },
): MobileCatalogEntry[] {
  const keyOf = (raw: string) => {
    const k = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    const aliases: Record<string, string> = { googlemail: "gmail", googlesheet: "googlesheets", googledoc: "googledocs", microsoftoutlook: "outlook" };
    return aliases[k] ?? k;
  };
  return entries.map((e) => {
    const nativeCount = opts.toolCounts.get(e.app_id.replace(/-/g, "_")) ?? e.actions.length;
    const toolsByProvider: Record<string, number> = { native: nativeCount };
    const providers = ["native"];
    const cloudApp = opts.cloud?.get(keyOf(e.app_id));
    if (cloudApp) {
      for (const p of cloudApp.providers) {
        if (p === "composio" && !opts.composio) continue;
        if (p === "nango" && !opts.nango) continue;
        if (!providers.includes(p)) providers.push(p);
        toolsByProvider[p] = cloudApp.toolsByProvider[p] ?? 0;
      }
    }
    const chosenProvider = pickChosenProvider(toolsByProvider, providers);
    const out: MobileCatalogEntry = {
      ...e,
      providers,
      chosenProvider,
      toolCount: toolsByProvider[chosenProvider] ?? 0,
      toolsByProvider,
    };
    if (cloudApp) {
      out.providerRefs = {
        composio: cloudApp.composioSlug,
        nango: cloudApp.nangoProvider,
        nangoAuthMode: cloudApp.nangoAuthMode,
      };
      if (cloudApp.icon) out.iconUrl = cloudApp.icon;
    }
    return out;
  });
}

export function mobileCatalogSummary() {
  return {
    total: MOBILE_CATALOG.length,
    implemented: MOBILE_CATALOG.filter((e) => e.status === "implemented").length,
    byPhase: [1, 2, 3, 4, 5].map((phase) => ({ phase, count: MOBILE_CATALOG.filter((e) => e.phase === phase).length })),
    byMethod: (["api", "intent", "accessibility", "device", "restricted_official_api_only"] as MobileMethod[]).map((method) => ({
      method,
      count: MOBILE_CATALOG.filter((e) => e.execution.primary === method).length,
    })),
  };
}

/** Capabilities for a set of installed Android packages (client-scanned). */
export function mobileCapabilities(installedPackages: string[], connectedProviders: Set<string>) {
  const installed = new Set(installedPackages);
  const byPackage = new Map<string, MobileCatalogEntry>();
  for (const e of MOBILE_CATALOG) if (e.package_name && !byPackage.has(e.package_name)) byPackage.set(e.package_name, e);
  const matches = [...installed]
    .map((pkg) => byPackage.get(pkg))
    .filter((e): e is MobileCatalogEntry => Boolean(e));
  return {
    installedConnectors: matches.map((e) => ({
      ...e,
      unifiedAccountConnected: IMPLEMENTED_DESKTOP_IDS.has(e.app_id) ? connectedProviders.has(e.app_id) : null,
    })),
    unknownInstalled: installedPackages.filter((p) => !byPackage.has(p)).length,
  };
}
