// UI-only copy. Conversation-language selection remains the existing shared policy.
const copy={
 en:{intro:'Optional. Furgo only saves the preferences you confirm for this pet.',save:'Save confirmed preferences',skip:'Skip',delete:'Delete Saved Preferences',close:'Close popup',privacy:'Privacy information',privacyPolicy:'Privacy Policy',confirmDelete:'Confirm before deleting saved preferences.',deleted:'Saved preferences deleted. Your Pet Profile and chat history are unchanged.'},
 zh:{intro:'此项可跳过。Furgo 仅保存您为这只宠物确认的偏好。',save:'保存已确认的偏好',skip:'跳过',delete:'删除已保存的偏好',close:'关闭弹窗',privacy:'隐私信息',privacyPolicy:'隐私政策',confirmDelete:'删除已保存的偏好前请先确认。',deleted:'已删除保存的偏好，宠物档案和聊天记录未更改。'},
 ms:{intro:'Pilihan sahaja. Furgo hanya menyimpan pilihan yang anda sahkan untuk haiwan peliharaan ini.',save:'Simpan pilihan yang disahkan',skip:'Langkau',delete:'Padam Pilihan Tersimpan',close:'Tutup tetingkap',privacy:'Maklumat privasi',privacyPolicy:'Dasar Privasi',confirmDelete:'Sahkan sebelum memadam pilihan tersimpan.',deleted:'Pilihan tersimpan telah dipadam. Profil haiwan dan sejarah sembang anda tidak berubah.'}
};
export function personalityUiText(language){return copy[language]||copy.en;}
