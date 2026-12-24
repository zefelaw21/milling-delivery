const mongoose = require('mongoose');

const socialLinkSchema = new mongoose.Schema(
  {
    platform: {
      type: String,
      trim: true,
      lowercase: true,
      required: true,
    },
    label: {
      type: String,
      trim: true,
      default: '',
    },
    url: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

/**
 * SiteSettings schema storing admin-editable storefront footer details
 * (address, phone numbers, email, operating hours, social media links, and localized copy).
 */
const siteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      default: 'DEFAULT_SITE_SETTINGS',
    },
    aboutText: {
      type: String,
      trim: true,
      default:
        'Stone-milled Ethiopian Shiro, Beso, Kolo, and Berbere blended to your exact KG and delivered fresh across Addis Ababa.',
    },
    aboutTextAm: {
      type: String,
      trim: true,
      default:
        'በመረጡት የኪሎግራም መጠን በዘመናዊ ወፍጮ የተፈጨ ሽሮ፣ በሶ፣ ቆሎ እና በርበሬ በአዲስ አበባ በፍጥነት ይደርስልዎታል።',
    },
    address: {
      type: String,
      trim: true,
      default: 'Piassa / Arada, Addis Ababa, Ethiopia',
    },
    addressAm: {
      type: String,
      trim: true,
      default: 'ፒያሳ / አራዳ፣ አዲስ አበባ፣ ኢትዮጵያ',
    },
    phone: {
      type: String,
      trim: true,
      default: '+251 911 000 001',
    },
    secondaryPhone: {
      type: String,
      trim: true,
      default: '+251 911 000 002',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'info@alemmill.et',
    },
    workingHours: {
      type: String,
      trim: true,
      default: 'Mon – Sun: 7:00 AM – 8:00 PM',
    },
    workingHoursAm: {
      type: String,
      trim: true,
      default: 'ሰኞ – እሑድ፡ ከጠዋቱ 1፡00 – ምሽቱ 2፡00',
    },
    socialLinks: {
      type: [socialLinkSchema],
      default: [
        { platform: 'telegram', label: 'Telegram', url: 'https://t.me/alemsmartmill', isActive: true },
        { platform: 'facebook', label: 'Facebook', url: 'https://facebook.com/alemsmartmill', isActive: true },
        { platform: 'instagram', label: 'Instagram', url: 'https://instagram.com/alemsmartmill', isActive: true },
        { platform: 'tiktok', label: 'TikTok', url: 'https://tiktok.com/@alemsmartmill', isActive: true },
        { platform: 'whatsapp', label: 'WhatsApp', url: 'https://wa.me/251911000001', isActive: true },
        { platform: 'youtube', label: 'YouTube', url: '', isActive: false },
      ],
    },
    copyrightText: {
      type: String,
      trim: true,
      default: 'Freshly Milled • Exact KG Pricing in ETB • Live Delivery Tracking',
    },
    copyrightTextAm: {
      type: String,
      trim: true,
      default: 'በትኩስነት የተፈጨ • ትክክለኛ የኪ.ግ ዋጋ በብር • የቀጥታ አቅርቦት ክትትል',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    vapidPublicKey: { type: String, default: '', select: false },
    vapidPrivateKey: { type: String, default: '', select: false },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
