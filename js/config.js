/**
 * Configuration Manager, Theme Branding & Client-Side Image Optimizer
 * Layering order: Built-in Defaults -> site-config.json -> Remote GAS Config -> localStorage overrides
 */

const STORAGE_CONFIG_KEY = 'agribank_portal_config_v1';
const STORAGE_ADMIN_PIN_KEY = 'agribank_portal_local_pin_v1';
const SESSION_AUTH_KEY = 'agribank_portal_admin_session_v1';

export const DEFAULT_DEMO_PIN = 'agribank2026';

export const COLOR_PRESETS = [
  { name: 'Đỏ đô Agribank (Chuẩn)', primary: '#AE1C3F', hover: '#8E1533', active: '#731029', soft: '#FDF2F4', border: '#F5CCD6' },
  { name: 'Đỏ thẫm truyền thống', primary: '#9B1B30', hover: '#7E1426', active: '#640E1D', soft: '#FDF2F4', border: '#F3C6CF' },
  { name: 'Đỏ tươi hiện đại', primary: '#C4161C', hover: '#A11116', active: '#820C10', soft: '#FEF2F2', border: '#FECACA' },
  { name: 'Đỏ trầm doanh nghiệp', primary: '#881337', hover: '#6E0E2C', active: '#570922', soft: '#FFF1F2', border: '#FECDD3' },
];

export const DEFAULT_CONFIG = {
  dataSource: {
    mode: 'demo', // 'demo' | 'gas' | 'sheet'
    gasUrl: '',
    sheetUrl: '',
    sheetName: 'KhachHang',
  },
  branding: {
    brandName: 'AGRIBANK',
    systemTitle: 'Cổng Tra Cứu Thông Tin Khách Hàng',
    branchName: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    lookupTitle: 'Tra cứu thông tin khoản vay',
    lookupSubtitle: 'Nhập Mã khách hàng để xem chi tiết dư nợ, lãi dự kiến và lịch đến hạn thanh toán.',
    inputPlaceholder: 'Ví dụ: KH001234',
    hotline: '1900 55 88 18',
    footerNote: 'Thông tin tra cứu chỉ mang tính chất tham khảo tại thời điểm cập nhật dữ liệu. Mọi thắc mắc vui lòng liên hệ chi nhánh Agribank gần nhất.',
    primaryColor: '#AE1C3F',
    logoUrl: 'assets/agribank-logo.svg',
    bannerEnabled: false,
    bannerUrl: '',
    bannerTitle: '',
    bannerSubtitle: '',
    bannerHeight: 'standard', // 'compact' | 'standard' | 'large'
  },
};

function mergeConfig(base, override) {
  if (!override || typeof override !== 'object') return structuredClone(base);
  return {
    dataSource: {
      ...base.dataSource,
      ...(override.dataSource || {}),
    },
    branding: {
      ...base.branding,
      ...(override.branding || {}),
    },
  };
}

let activeConfig = structuredClone(DEFAULT_CONFIG);

/**
 * Load configuration from static site-config.json then merge localStorage overrides.
 */
export async function loadInitialConfig() {
  let merged = structuredClone(DEFAULT_CONFIG);

  try {
    const res = await fetch('./site-config.json', { cache: 'no-cache' });
    if (res.ok) {
      const staticCfg = await res.json();
      merged = mergeConfig(merged, staticCfg);
    }
  } catch {
    // Ignore when opened directly or missing static config
  }

  try {
    const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (saved) {
      merged = mergeConfig(merged, JSON.parse(saved));
    }
  } catch {
    // Ignore storage read errors
  }

  activeConfig = merged;
  return activeConfig;
}

export function getConfig() {
  return activeConfig;
}

export function saveConfigLocally(nextConfig) {
  activeConfig = mergeConfig(DEFAULT_CONFIG, nextConfig);
  try {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(activeConfig));
  } catch (err) {
    throw new Error('Không thể lưu vào trình duyệt (có thể ảnh logo/banner quá lớn). Hãy chọn ảnh nhẹ hơn hoặc dùng đường dẫn URL.');
  }
  return activeConfig;
}

export function mergeRemoteBranding(remoteBranding) {
  if (!remoteBranding || typeof remoteBranding !== 'object') return activeConfig;
  activeConfig = mergeConfig(activeConfig, { branding: remoteBranding });
  return activeConfig;
}

export function resetLocalConfigOverrides() {
  try {
    localStorage.removeItem(STORAGE_CONFIG_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Build a clean JSON string safe to commit to GitHub Pages as site-config.json
 * (Never includes admin passwords or session tokens).
 */
export function buildExportableSiteConfig(cfg = activeConfig) {
  const safe = mergeConfig(DEFAULT_CONFIG, cfg);
  return JSON.stringify(safe, null, 2);
}

/**
 * Local Admin PIN management (used in Demo / Public Sheet modes; GAS mode verifies server-side).
 */
export function getLocalAdminPin() {
  try {
    return localStorage.getItem(STORAGE_ADMIN_PIN_KEY) || DEFAULT_DEMO_PIN;
  } catch {
    return DEFAULT_DEMO_PIN;
  }
}

export function setLocalAdminPin(newPin) {
  const clean = String(newPin || '').trim();
  if (clean.length < 4) {
    throw new Error('Mã PIN quản trị cần ít nhất 4 ký tự.');
  }
  localStorage.setItem(STORAGE_ADMIN_PIN_KEY, clean);
}

export function getAdminSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAdminSession(pin) {
  sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify({ unlocked: true, pin, at: Date.now() }));
}

export function clearAdminSession() {
  sessionStorage.removeItem(SESSION_AUTH_KEY);
}

/**
 * Apply Agribank branding (color tokens, logo, banner, page title, footer) live to the DOM.
 */
export function applyBrandingToDOM(cfg = activeConfig) {
  const b = cfg.branding || DEFAULT_CONFIG.branding;

  // Apply primary color preset tokens
  const preset =
    COLOR_PRESETS.find((p) => p.primary.toLowerCase() === (b.primaryColor || '').toLowerCase()) ||
    COLOR_PRESETS[0];

  const root = document.documentElement;
  root.style.setProperty('--color-primary', preset.primary);
  root.style.setProperty('--color-primary-hover', preset.hover);
  root.style.setProperty('--color-primary-active', preset.active);
  root.style.setProperty('--color-primary-soft', preset.soft);
  root.style.setProperty('--color-primary-border', preset.border);

  // Document Title
  document.title = `${b.systemTitle || 'Tra cứu thông tin'} — ${b.brandName || 'Agribank'}`;

  // Header Logo & Text
  const logoImg = document.getElementById('brandLogoImg');
  const brandTextGroup = document.getElementById('brandTextGroup');
  const brandTitleEl = document.getElementById('brandTitle');
  const brandSubtitleEl = document.getElementById('brandSubtitle');

  const logoSrc = b.logoUrl || 'assets/agribank-logo.svg';
  const isDefaultSvgWordmark = logoSrc.endsWith('assets/agribank-logo.svg');

  if (logoImg) {
    logoImg.src = logoSrc;
    logoImg.alt = `${b.brandName || 'Agribank'} — ${b.systemTitle || ''}`;
  }

  if (brandTextGroup) {
    // Default SVG already renders "AGRIBANK / TRA CỨU THÔNG TIN KHÁCH HÀNG" wordmark cleanly.
    // When admin uploads a custom logo, show text group alongside unless brandName is blank.
    brandTextGroup.classList.toggle('brand-text-group--hidden', isDefaultSvgWordmark);
  }

  if (brandTitleEl) brandTitleEl.textContent = b.systemTitle || 'Cổng Tra Cứu Thông Tin Khách Hàng';
  if (brandSubtitleEl) brandSubtitleEl.textContent = b.branchName || '';

  // Optional Banner
  const bannerEl = document.getElementById('siteBanner');
  const bannerImg = document.getElementById('siteBannerImg');
  const bannerTitle = document.getElementById('siteBannerTitle');
  const bannerSubtitle = document.getElementById('siteBannerSubtitle');

  if (bannerEl) {
    const hasBannerContent = Boolean(b.bannerUrl || b.bannerTitle || b.bannerSubtitle);
    const shouldShow = Boolean(b.bannerEnabled && hasBannerContent);
    bannerEl.hidden = !shouldShow;

    if (shouldShow) {
      bannerEl.classList.remove('site-banner--compact', 'site-banner--standard', 'site-banner--large', 'site-banner--pure-image');
      bannerEl.classList.add(`site-banner--${b.bannerHeight || 'standard'}`);

      const hasText = Boolean((b.bannerTitle || '').trim() || (b.bannerSubtitle || '').trim());
      if (!hasText && b.bannerUrl) {
        bannerEl.classList.add('site-banner--pure-image');
      }

      if (bannerImg) {
        if (b.bannerUrl) {
          bannerImg.src = b.bannerUrl;
          bannerImg.hidden = false;
        } else {
          bannerImg.hidden = true;
        }
      }
      if (bannerTitle) {
        bannerTitle.textContent = b.bannerTitle || '';
        bannerTitle.hidden = !(b.bannerTitle || '').trim();
      }
      if (bannerSubtitle) {
        bannerSubtitle.textContent = b.bannerSubtitle || '';
        bannerSubtitle.hidden = !(b.bannerSubtitle || '').trim();
      }
    }
  }

  // Lookup Card Texts
  const lookupTitleEl = document.getElementById('lookupTitle');
  const lookupSubtitleEl = document.getElementById('lookupSubtitle');
  const lookupInputEl = document.getElementById('customerCodeInput');

  if (lookupTitleEl) lookupTitleEl.textContent = b.lookupTitle || DEFAULT_CONFIG.branding.lookupTitle;
  if (lookupSubtitleEl) lookupSubtitleEl.textContent = b.lookupSubtitle || DEFAULT_CONFIG.branding.lookupSubtitle;
  if (lookupInputEl) lookupInputEl.placeholder = b.inputPlaceholder || DEFAULT_CONFIG.branding.inputPlaceholder;

  // Footer
  const footerNoteEl = document.getElementById('footerNote');
  const footerBranchEl = document.getElementById('footerBranch');
  const footerHotlineLink = document.getElementById('footerHotlineLink');
  const footerHotlineText = document.getElementById('footerHotlineText');

  if (footerNoteEl) footerNoteEl.textContent = b.footerNote || DEFAULT_CONFIG.branding.footerNote;
  if (footerBranchEl) footerBranchEl.textContent = b.branchName || DEFAULT_CONFIG.branding.branchName;

  if (footerHotlineLink && footerHotlineText) {
    const hotline = (b.hotline || '').trim();
    if (hotline) {
      footerHotlineLink.hidden = false;
      footerHotlineLink.href = `tel:${hotline.replace(/\s+/g, '')}`;
      footerHotlineText.textContent = hotline;
    } else {
      footerHotlineLink.hidden = true;
    }
  }
}

/**
 * Compress an uploaded image file to a lightweight Data URL (safe for localStorage & Google Sheets cell).
 * @param {File} file
 * @param {{ maxWidth: number, maxHeight: number, quality?: number, preferPng?: boolean }} opts
 * @returns {Promise<string>}
 */
export function compressImageFile(file, { maxWidth, maxHeight, quality = 0.82, preferPng = false }) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP, SVG).'));
      return;
    }

    // Keep SVG files crisp and tiny directly
    if (file.type === 'image/svg+xml') {
      if (file.size > 35000) {
        reject(new Error('Tệp SVG quá lớn (>35KB). Vui lòng tối ưu kích thước ảnh.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh SVG.'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp hình ảnh bị lỗi hoặc không được hỗ trợ.'));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const mime = preferPng ? 'image/png' : 'image/webp';
        let dataUrl = canvas.toDataURL(mime, quality);
        // Fallback if browser doesn't support image/webp encoding
        if (!preferPng && !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // Guard for Google Sheets single-cell 50,000 char limit
        if (dataUrl.length > 44000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }

        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
