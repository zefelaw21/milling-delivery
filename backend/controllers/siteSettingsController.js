const { SiteSettings } = require('../models');
const asyncHandler = require('../utils/asyncHandler');

const getOrCreateSiteSettings = async () => {
  let settings = await SiteSettings.findOne({ key: 'DEFAULT_SITE_SETTINGS' });
  if (!settings) {
    settings = await SiteSettings.create({ key: 'DEFAULT_SITE_SETTINGS' });
  }
  return settings;
};

/**
 * Normalizes a URL and blocks unsafe protocols like javascript: or data:.
 */
const sanitizeUrl = (raw = '') => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

/**
 * GET /api/v1/site-settings
 * Public: Returns storefront footer address, phones, hours, and social media links.
 */
const getSiteSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateSiteSettings();
  res.json({
    success: true,
    data: settings,
  });
});

/**
 * PUT /api/v1/site-settings
 * Admin: Updates storefront footer contact details, text, and media links.
 */
const updateSiteSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSiteSettings();

  const stringFields = [
    'aboutText',
    'aboutTextAm',
    'address',
    'addressAm',
    'phone',
    'secondaryPhone',
    'email',
    'workingHours',
    'workingHoursAm',
    'copyrightText',
    'copyrightTextAm',
  ];

  for (const field of stringFields) {
    if (req.body[field] !== undefined) {
      settings[field] = String(req.body[field]).trim();
    }
  }

  if (Array.isArray(req.body.socialLinks)) {
    settings.socialLinks = req.body.socialLinks
      .filter((item) => item && (item.platform || item.label || item.url))
      .map((item) => ({
        platform: String(item.platform || 'website').trim().toLowerCase(),
        label: String(item.label || item.platform || 'Link').trim(),
        url: sanitizeUrl(item.url),
        isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
      }));
  }

  settings.updatedBy = req.user._id;
  await settings.save();

  res.json({
    success: true,
    message: 'Footer & site settings updated successfully',
    data: settings,
  });
});

module.exports = {
  getSiteSettings,
  updateSiteSettings,
};
