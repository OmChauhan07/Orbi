pub mod cdp;
pub mod resolver;

pub use cdp::{
    BrowserDriverStatus, CdpManager, CloseTabResult, OpenTabResult, OrbiTabInfo,
    SessionTabRegistry, detect_chrome_installation, validate_http_url,
};
pub use resolver::{ResolvedWebsite, resolve_website_url};
