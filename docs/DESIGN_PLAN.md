# Portfolio: تصور التصميم (v1، قبل التنفيذ)

## 1. مين بيزور الموقع وعايز يعرف إيه
- **Recruiter / HR** (30 ثانية): إنت مين، بتعمل إيه، الـ CV فين، إزاي يكلمك.
- **Tech lead / AI engineer** (3-5 دقايق): بنيت إيه بجد، الـ architecture، الأرقام، الكود.
- **Founder / مستثمر** (Scoutriq): الجوايز والـ product.

الموقع لازم يخدم الـ 3 من غير ما يبقى طويل.

## 2. الفكرة الأساسية: "Annotated Frame"
شغلك الأهم (Scoutriq) هو إن VLM بيقرا فريم من ماتش كورة ويستخدم أدوات CV (detection, tracking, pose) عشان يطلع insight.
**الموقع كله مبني على نفس الفكرة:** الصفحة كأنها فريم بيتحلل، والمعلومات عنك بتظهر كأنها detections عليه.

- **Hero:** فريم من ماتش (أو رسمة ملعب SVG لو مفيش فوتيج مسموح بيه). أول ما الصفحة تفتح بتترسم bounding boxes على اللاعيبة مرة واحدة بس، وجنبها سطر reasoning قصير بيتكتب: إيه اللي الموديل شايفه. تحتها اسمك وسطر واحد: إيه اللي بتبنيه.
- ده **الحاجة الجريئة الوحيدة** في الموقع. باقي الصفحة هادية ومنظمة.

## 3. الحاجة اللي هتميزك عن أي AI engineer تاني: "Ask my work"
شات صغير في الموقع، بس **agent حقيقي** (RAG على الـ CV والمشاريع):
- الزائر يسأل: "عمل إيه في الـ async؟" أو "عنده خبرة في RAG؟"
- الإجابة بتطلع ومعاها **trace ظاهر**: retrieved من أنهي مشروع، أنهي tool اتنادى، كام ms.
- بيجاوب بالعربي والإنجليزي (ده تخصصك أصلاً).
- ده نفسه مشروع portfolio: بيوري RAG + agents + streaming + evaluation في حاجة الـ recruiter بيلمسها بإيده.
- Backend: Vercel serverless function + Groq (gpt-oss)، الـ API key بتاعك بيتحط في Vercel env vars بإيدك، مع rate limit عشان محدش يصرف الـ quota.

## 4. الأقسام بالترتيب
| # | القسم | طريقة العرض |
|---|---|---|
| 1 | Hero | الفريم المتحلل + الاسم + سطر + زرارين: Download CV / Ask my work |
| 2 | Ask my work | الشات بالـ trace، و3 أسئلة جاهزة يدوس عليها |
| 3 | Selected work | مش grid كروت متشابهة. **Case study واحد كبير** (Scoutriq) وبعده قايمة مشاريع كل سطر فيها: المشكلة، إيه اللي اتبنى، النتيجة، الـ stack. كل مشروع ليه صفحة لوحده |
| 4 | Record | الجوايز معروضة كـ **جدول نتائج ماتشات** (البطولة، عدد الفرق، المركز، المشروع). ده من عالم الكورة ومعلومة حقيقية مش زينة |
| 5 | Path | timeline: Kafr El Sheikh → DEPI → ITI × NVIDIA → Huawei → Scoutriq |
| 6 | Contact | إيميل، LinkedIn، GitHub، HF، Download CV |

### صفحة كل مشروع (/work/[slug])
Problem → What I built (architecture diagram HTML مش صورة) → Decisions & trade-offs → Result بالأرقام → What I'd do next → روابط (GitHub / live demo / video).
- **RentHub:** chart حقيقي لـ 18.3s → 2.8s (6.6×).
- **Ajaia Docs:** live link (موجود على Vercel) + الـ screenshots.
- **Scoutriq:** بأمانة: جزءك = VLM layer + chatbot + drill recommendation + FastAPI services، والـ CV models من زميلك.
- **Fine-tuning, NL→SQL, Procurement agents, n8n agent:** صفحات أقصر.

## 5. الـ Design tokens (مبدئي)
- **ألوان (light، cool):**
  - `chalk` #F2F4F1 خلفية (أبيض خطوط الملعب، مش كريمي)
  - `ink` #15213B نص وعناوين (navy مش أسود)
  - `track` #0096A0 لون الـ detection boxes والـ links
  - `telestrator` #F0B92B أصفر تعليق المحللين، للـ highlight بس وبقلة
  - `turf` #2E5E4E للملعب في الـ hero بس
  - `muted` #5B6577 نص ثانوي
- **خطوط:** Archivo (فيه width axis: condensed للعناوين زي لوحات النتايج، normal للنص) + IBM Plex Sans Arabic للعربي (جربناه قبل كده وبيرندر صح).
- **Layout:** محاذاة يمين/شمال حسب اللغة، عمود نص max ~70 حرف، شبكة 12 عمود، الـ hero full-width.
- **Motion:** لحظة واحدة بس (رسم الـ boxes في الـ hero). باقي الحركة رد فعل على الزائر (فتح trace، hover على صف في الجدول). احترام prefers-reduced-motion.

## 6. حاجات مش هنعملها (عشان مايبانش template)
- مفيش dark + أخضر نيون، ولا كريمي + برتقالي.
- مفيش عناوين صغيرة ALL CAPS فوق كل section، ولا 01/02/03 إلا في حاجة ترتيبها حقيقي (الـ timeline وخطوات الـ case study).
- مفيش كروت متطابقة بـ shadow واحد، ولا gradients للزينة، ولا fade-up على كل section.
- مفيش emojis (زي ما اتفقنا).
- مفيش أرقام مخترعة: أي رقم لازم يكون حقيقي.

## 7. Stack التنفيذ والاسكيلز
| الجزء | الأداة | الاسكيل |
|---|---|---|
| Framework | Next.js 15 (App Router) + TypeScript | nextjs-developer, typescript-pro, react-specialist |
| Styling | Tailwind v4 + CSS variables للـ tokens | frontend-design (جديد) |
| المحتوى | MDX لكل case study + ملف data واحد للـ CV | documentation-writer |
| Ask my work | Vercel AI SDK + Groq + retrieval بسيط على المحتوى | rag-engineer, vector-search-engineer |
| Charts | SVG/HTML مبني يدوي | dataviz |
| الكلام | copy إنجليزي واضح وعربي | marketing-skills:copywriting, copy-editing |
| SEO | metadata + OG image + Person JSON-LD + sitemap | marketing-skills:ai-seo, schema, seo-audit |
| Monogram / OG image | لوجو بسيط SS | graphic-design-skill |
| مراجعة | accessibility + performance + security للـ API | code-review, security-reviewer, performance-optimizer |
| بعد الـ launch | بوست LinkedIn + تحديث Featured | linkedin-post-writer, linkedin-profile-optimizer |
| Deploy | Vercel (عندك account من Ajaia) | - |

## 8. مراحل التنفيذ
1. Scaffold + tokens + layout + الـ Hero (أراجعه بـ screenshot).
2. Selected work + صفحات المشاريع + Record + Path + Contact.
3. Ask my work (agent + trace + rate limit).
4. EN/AR + SEO + accessibility + mobile.
5. Deploy على Vercel + دومين.

## تعديلات v2 (2026-12-03)
- الباليت الجديدة: bg #F5F7FB، ink #0B1533، cobalt #2346E8 (لينكات وboxes)، lime #A6E35A (من لوجو Scoutriq، fills بس)، muted #59637E.
- الـ Hero: صورة شريف الحقيقية و detection box بيقفل على الوش مرة واحدة (بدل ملعب الـ SVG).
- Scoutriq: تمارين فردية مش ماتشات. المكتوب من تقارير شريف التقنية والـ git بس؛ الـ perception core شغل عبدالرحمن.
- Ajaia Docs اتشال.
- المساعد: زرار عائم في جنب الصفحة بيفتح chat popup.
- صور حقيقية: Scoutriq (غلاف تمرين + فريم تحليل)، n8n workflow، صور Techne و Creativa. باقي المسابقات مستنية صور.

## قرارات اتاخدت (2026-12-03)
- Ask my work: **موجود** من أول إصدار، بـ Groq، والـ key إنت بتحطه في Vercel.
- اللغات: **إنجليزي + عربي** بـ toggle و RTL كامل.
- الـ Hero: **ملعب SVG** (من غير فوتيج Scoutriq).
- الشكل: **light chalk** زي ما هو في القسم 5.

## 10. الـ AI Agent: "مساعد بشمهندس شريف" (النطاق، الـ architecture التفصيلي بعد الديزاين)
بيكلم الزائر على إنه المساعد الشخصي لشريف. الـ capabilities:

| Capability | بيعمل إيه | Tool |
|---|---|---|
| Q&A عن شريف | يجاوب من الـ CV والمشاريع بـ citations | `search_knowledge` (RAG) |
| روابط | يبعت لينك المشروع / GitHub / LinkedIn / HF / CV كـ cards في الشات | `get_links` |
| رسالة لشريف | الزائر يسيب رسالة، الـ agent يلخصها ويبعتها **لإيميل شريف بس** | `send_message_to_sherif` (Gmail API) |
| حجز معاد | interview / استشارة / مكالمة: يشوف المواعيد الفاضية ويحجز ويبعت invite فيها Google Meet | `check_availability`, `book_meeting` (Calendar API) |
| Job-fit check | الـ recruiter يلزق الـ JD، الـ agent يطابق كل requirement بدليل من مشاريعك وبيقول الـ gaps بأمانة | `match_job_description` |
| Lead capture | يجمع الاسم، الشركة، نوع الطلب، ويبعت إشعار فوري لشريف (Telegram) | `notify_sherif` |

### أفكار إضافية مقترحة
- **Generative UI:** الإجابة ممكن ترجع project card أو جدول مواعيد تدوس عليه بدل نص بس.
- **Owner dashboard (/admin):** كل المحادثات والـ leads والحجوزات، محمي بباسورد.
- **Observability + Evals:** كل محادثة متتبعة (Langfuse)، golden dataset أسئلة وإجابات، ونتايج الـ eval تتعرض في صفحة المشروع. دي أكبر gaps عندك في الـ CV، والـ agent ده بيقفلها.
- **Voice (اختياري):** الزائر يسأل بصوته بالعربي.

### قواعد أمان لازم تتعمل من الأول
- الـ agent **مايبعتش إيميل لأي حد غير شريف**، ومايقراش inbox شريف خالص (scope = send فقط). ده بيمنع إن حد يستخدمه spam أو يسرب بيانات.
- الحجز بس في **booking windows** شريف بيحددها، والزائر مايشوفش تفاصيل الكاليندر، بس free/busy.
- قبل أي action (بعت/حجز) الـ agent يعرض ملخص والزائر يأكد.
- Rate limit + cost cap يومي + حماية من prompt injection + off-topic refusal.
- الـ tokens (Google OAuth refresh token، Groq key، Telegram) في Vercel env vars، شريف بيحطها بنفسه.

الـ stack المبدئي: LangGraph (أو Vercel AI SDK tools) + Groq + Postgres/pgvector (Neon) + Google APIs. القرار النهائي وتقييمه في مرحلة الـ architecture.

## 9. محتاج منك
- صورة شخصية واضحة (اختياري).
- فريم أو clip قصير من Scoutriq مسموح ينزل public؟ (لو لأ هعمل ملعب SVG).
- GROQ_API_KEY: هتحطه إنت في Vercel، أنا مش هلمسه.
- دومين؟ (sherifsamy.dev مثلاً، أو نبدأ بـ xxx.vercel.app).

## النسخة 3 (2026-12-23)، وهي اللي على الموقع
النسخة دي بتلغي الـ layout والألوان والخطوط اللي فوق. التصميم اتوافق عليه على canvas قبل الكود.

- **الفكرة:** حرف الشين. اللوجو شين، وخطوات كل مشروع مرسومة كسنان شين متوصلة، والنقطة فوق السنة معناها "ده شغل شريف".
- **الترتيب:** صورة شريف، المشاريع (شاشة واحدة)، الجوايز، المسيرة، التواصل.
- **شاشة المشاريع (`Projects.tsx`، 2026-12-30):** صف فيه كل المشاريع، واللي يتداس عليه بيظهر كبير: واجهته، ومحادثات حقيقية، وأهم رقم، و"قِستها إزاي". الأرقام كلها في `src/content/cases.ts` ومصدرها تقارير المشاريع. لينكات زي `#saari` بتختار المشروع.
- **القصة الكاملة:** صفحة لكل مشروع في `/[lang]/work/[project]`، فيها السباق ونقط الاختبارات وباقي التفاصيل.
- **كل قسم لون كامل:** cobalt #2346E8، lime #B8F25A (Scoutriq)، sky #9CCBFF (ساري)، violet #A99CFF (Rental Hub)، mist #E8EDFF، ink #0E1233، أبيض. مفيش dark mode، لأن الألوان نفسها هي التصميم.
- **الخط:** Alexandria للعربي والإنجليزي. العربي من غير letter-spacing وبسطر أعلى، علشان الحروف متوصلة وليها نقط تحت.
- **المساعد:** رسمة لشريف واقفة في عمود فاضي على جنب الصفحة. جملته وأسئلته بيتغيروا مع كل قسم، ولما يتفتح بيطل من فوق ورقة الشات. حالاته: عادي، بيسلّم، بيشاور، بيسمع، بيفكر، بيتكلم، فرحان.
- **حاجات الزائر بيعملها بنفسه:** سباق RentHub بالوقت الحقيقي، ونقط الاختبارات الحقيقية، والسؤال كتابة أو صوت.
- **الصور:** صورة Scoutriq من فيديو شرح الـ T-test بتاع المنتج.
