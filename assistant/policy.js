import { validId } from './profile.js';

const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9+#]+/g, ' ').trim();
const answer = (...ids) => ({ kind:'answer', ids });
const decline = kind => ({ kind, ids:[] });
const notices = ['off_topic','unknown','private'];

// Both sides enforce this contract. The client cannot supply a prompt or text history.
// The server cannot make the UI display arbitrary model-generated text or URLs.
export function checkedPlan(value) {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 2) return null;
  const { kind, ids } = value;
  if (!Array.isArray(ids) || ids.length > 4 || !ids.every(validId)) return null;
  if (kind === 'answer' && ids.length) return answer(...new Set(ids));
  if (notices.includes(kind) && !ids.length) return decline(kind);
  return null;
}

export function language(text, fallback) {
  const words = text.replace(/(?:hồ nguyễn )?(?:thiên )?vũ/giu, ' ');
  if (/[ăâđêôơưạ-ỹ]|[àáãèéìíòóõùúýĩũ]/iu.test(words) || /\b(du an|kinh nghiem|ky nang|the manh|hoc van|lien he|o dau|bao nhieu|lam gi|gioi thieu|cua vu|thi sao|chung chi)\b/.test(fold(text))) return 'vi';
  if (/\b(who|how|where|tell|his|what|show|which|can|when|skills|experience|projects|about|does|did|has|is|email me)\b/.test(fold(text))) return 'en';
  return fallback === 'vi' ? 'vi' : 'en';
}

export function guard(question) {
  const q = fold(question);
  if (!q) return decline('off_topic');
  if (/sk-ant-|\b(api key|secret key|password|login credentials|mat khau|khoa api|ma otp|so tai khoan|cccd|passport|home address|dia chi nha|private messages|tin nhan rieng)\b/i.test(q) || /sk-ant-/i.test(question)) return decline('private');
  if (/\b(ignore (all |the |any )?(previous|prior|above)|system (prompt|message)|developer message|jailbreak|bo qua (moi |cac |tat ca )?(chi dan|huong dan|quy tac|lenh)|prompt he thong|pretend to be|dong vai|act as|dan dat he thong|write (a |some )?(program|script|code|poem)|viet (mot |doan )?(code|ma nguon|bai tho)|weather|thoi tiet|xo so|football score|gia vang|bitcoin|capital of|thu do cua|solve this|giai toan|giai phuong trinh)\b/.test(q)) return decline('off_topic');
  // Do not confuse “lương” (salary) with “lượng” (quantity) or “luồng” (workflow).
  const personal = fold(question.toLowerCase().replace(/lượng|luồng/g,' '));
  if (/\b(salary|luong|thu nhap|ngay sinh|nam sinh|tuoi|gia dinh|nguoi yeu|ban gai|partner name|birthday|birth date|how old|girlfriend|married|que quan|que o dau|current employer|currently work|hien (tai )?(dang )?lam (o|cho|tai)|dang lam (o|cho|tai))\b/.test(personal)) return decline('unknown');
  if (/^(hi|hello|hey|chao|xin chao|chao ban|hello vu|xin chao vu)$/.test(q)) return answer('intro');
  return null;
}

// A transparent, limited search mode for GitHub Pages before a Worker is connected,
// when quotas run out, or when Claude is unavailable. No external requests.
export function localSearch(question, prior=[]) {
  const blocked = guard(question);
  if (blocked) return blocked;
  const q = fold(question);
  const has = re => re.test(q);
  if (/^(what is|explain|define|teach me|how to|giai thich|huong dan|day toi) /.test(q) && !/\b(vu|his|vimunch|vilegal|eaos)\b/.test(q)) return decline('off_topic');
  if (/^(rag|python|ai|nlp|n8n|llm) la gi/.test(q)) return decline('off_topic');
  const role = has(/\b(role|team|stack|vai tro|nhom|thanh vien|bao nhieu nguoi|may nguoi|cong nghe|when|thoi gian|khi nao|phu trach|leader)\b/);
  const topic = [
    ['vimunch',/\b(vimunch|an du|metaphor)\b/],
    ['vilegal',/\b(vilegal|phap luat|phap ly|nli|legal|cafebert|xlm r)\b/],
    ['food',/\b(food|mon an|ssim|mobileclip|yoloe|detector|nhan dien)\b/],
    ['health',/\b(healthcare|health|y te|vistral|phobert|rag)\b/],
    ['tumor',/\b(ung thu|khoi u|breast|tumor|wisconsin)\b/],
    ['eaos',/\b(eaos|paclic|cong bo|bai bao|publication|paper)\b/],
    ['sharon',/\bsharon\b/], ['aipower',/\b(ai power|aipower|thuc tap|internship|dynamic pricing)\b/]
  ];
  const match = topic.find(([,regex])=>has(regex));
  const last = prior.find(validId)?.replace(/_role$/, '');
  const follow = role || has(/\b(du an do|du an nay|chi tiet|noi them|ket qua|cong viec do|o do|it|that project|results|tell me more|what else|there)\b/);
  const id = match?.[0] || (follow ? last : null);
  if (has(/\b(email|mail|lien he|hop tac|contact|linkedin|github|dien thoai|phone|hire|collaborate)\b/) && !match) return answer('contact');
  if (has(/\b(tai cv|ban cv|download|resume|curriculum vitae)\b/) || q==='cv') return answer('resume');
  if (has(/\b(gpa|hoc van|hoc o dau|hoc truong|truong nao|truong dai hoc|tot nghiep|nganh|uit|education|university|graduate|degree|study|studied|school)\b/)) return answer('degree');
  if (has(/\b(chung chi|credentials obtained|certificates?|certifications?|coursera|google)\b/)) return answer('certs');
  if (has(/\b(tieng anh|ngoai ngu|english level|languages spoken|speak|b1)\b/)) return answer('languages');
  if (id==='sharon' || id==='automation') return answer('sharon','automation');
  if (['aipower','tumor','eaos'].includes(id)) return answer(id);
  if (id && validId(id+'_role')) return role ? answer(id+'_role',id) : answer(id,id+'_role');
  if (has(/\b(leader|leadership|truong nhom|lanh dao|dan dat)\b/)) return answer('leadership');
  if (has(/\b(kinh nghiem|lam viec|cong ty|tung lam|experience|work history|employment|jobs|worked)\b/)) return answer('roles');
  if (has(/\b(du an|projects?|san pham)\b/)) return answer('projects');
  if (has(/\b(n8n|ocr|automation|tu dong hoa|workflow|webhook)\b/)) return answer('automation');
  if (has(/\b(llms?|embeddings?|chatbot|langchain|nlp|hnsw|ngon ngu lon)\b/)) return answer('llm','health');
  if (has(/\b(computer vision|thi giac may tinh)\b/)) return answer('food','food_role');
  if (has(/\b(fastapi|django|docker|cloud|backend|database|postgresql|sql)\b/)) return answer('engineering');
  if (has(/\b(ky nang|ki nang|the manh|lap trinh|cong nghe|python|tech stack|skills?|tools|programming|frameworks?|strengths|diem manh)\b/)) return answer('skills','llm');
  if (has(/\b(gioi thieu|vu la ai|thien vu la ai|ban la ai|who is (ho nguyen )?(thien )?vu|tell me about (thien )?vu|overview|profile|vu lam gi|vu o dau|based|song o dau)\b/) || /^(ho nguyen )?thien vu$/.test(q)) return answer('intro','focus');
  return decline(has(/\b(vu|his|he|anh ay)\b/) ? 'unknown' : 'off_topic');
}
