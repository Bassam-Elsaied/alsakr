import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

loadDotenv({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { ROLE_GRANTS, aboutPageBody, privacyPageDefaults, serializePrivacyPage } from '@alsakr/contracts';
import sharp from 'sharp';
import { PrismaClient, type Locale } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function roles() {
  for (const [key, permissions] of Object.entries(ROLE_GRANTS)) {
    const role = await prisma.role.upsert({ where: { key }, update: { name: key }, create: { key, name: key } });
    for (const permissionKey of permissions) {
      const permission = await prisma.permission.upsert({
        where: { key: permissionKey },
        update: {},
        create: { key: permissionKey },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }
}

async function demoImage(storageKey: string, label: string) {
  const directory = path.resolve(process.env.MEDIA_ROOT ?? './data/media', 'public', storageKey);
  await mkdir(directory, { recursive: true });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="100%" height="100%" fill="#F8F6F0"/><rect x="48" y="48" width="1104" height="804" fill="none" stroke="#C89B45" stroke-width="6"/><text x="600" y="820" text-anchor="middle" fill="#79531B" font-size="28" font-family="sans-serif">${label}</text></svg>`;
  const buffer = Buffer.from(svg);
  const logo = await sharp(path.resolve(dirname(fileURLToPath(import.meta.url)), '../../../assets/brand/logo-icon.svg')).resize({ width: 460 }).png().toBuffer();
  const logoMeta = await sharp(logo).metadata();
  const composed = await sharp(buffer)
    .composite([{ input: logo, left: Math.round((1200 - (logoMeta.width ?? 760)) / 2), top: 70 }])
    .webp({ quality: 82 })
    .toBuffer();
  for (const width of [480, 960, 1600, 2000]) {
    const name = width === 2000 ? 'original.webp' : `w${width}.webp`;
    await sharp(composed).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(directory, name));
  }
  return prisma.mediaAsset.upsert({
    where: { storageKey },
    update: { status: 'READY' },
    create: {
      storageKey,
      mimeType: 'image/webp',
      sizeBytes: buffer.length,
      width: 1200,
      height: 900,
      status: 'READY',
      translations: {
        create: [
          { locale: 'ar', alt: 'صورة تجريبية' },
          { locale: 'en', alt: 'Demo image' },
        ],
      },
    },
  });
}

function photoKey(fileName: string) {
  return `photo-${fileName.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

async function importPhoto(fileName: string) {
  const source = path.resolve(dirname(fileURLToPath(import.meta.url)), '../../../assets/catalog', fileName);
  const storageKey = photoKey(fileName);
  const directory = path.resolve(process.env.MEDIA_ROOT ?? './data/media', 'public', storageKey);
  await mkdir(directory, { recursive: true });
  const meta = await sharp(source).metadata();
  for (const width of [480, 960, 1600, 2000]) {
    const name = width === 2000 ? 'original.webp' : `w${width}.webp`;
    await sharp(source).resize({ width, height: width, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 100 }).toFile(path.join(directory, name));
  }
  const alt = fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  return prisma.mediaAsset.upsert({
    where: { storageKey },
    update: { status: 'READY', width: meta.width ?? null, height: meta.height ?? null },
    create: {
      storageKey,
      mimeType: 'image/webp',
      sizeBytes: meta.size ?? 0,
      width: meta.width ?? null,
      height: meta.height ?? null,
      status: 'READY',
      translations: {
        create: [
          { locale: 'ar', alt },
          { locale: 'en', alt },
        ],
      },
    },
  });
}

const sampleNote = {
  ar: 'سعر وصورة تجريبيان للعرض والاستفسار، ويمكن تعديلهما من لوحة التحكم. لا يوجد شراء من الموقع.',
  en: 'Sample price and image for display and inquiry. Replace them from the dashboard. The site does not sell this item.',
};

function published<T extends Record<string, unknown>>(draft: T, fields: string[]) {
  const data: Record<string, unknown> = { status: 'PUBLISHED', publishedAt: new Date() };
  for (const field of fields) {
    const publishedKey = `published${field.charAt(0).toUpperCase()}${field.slice(1)}`;
    data[publishedKey] = draft[field] ?? null;
  }
  return data;
}

async function translation(
  model: 'pageTranslation' | 'categoryTranslation' | 'productTranslation' | 'serviceTranslation' | 'projectTranslation' | 'albumTranslation',
  fk: string,
  parentId: string,
  locale: Locale,
  draft: Record<string, unknown>,
  fields: string[],
) {
  const delegate = prisma[model] as unknown as {
    upsert: (args: unknown) => Promise<unknown>;
  };
  await delegate.upsert({
    where: { [`${fk}_locale`]: { [fk]: parentId, locale } },
    update: { ...draft, ...published(draft, fields) },
    create: { ...draft, locale, [fk]: parentId, ...published(draft, fields) },
  });
}

type WorkSeed = {
  n: number;
  sort: number;
  year: number;
  location: string;
  featured: boolean;
  arSlug: string;
  enSlug: string;
  arTitle: string;
  enTitle: string;
  arSummary: string;
  enSummary: string;
  arBody: string;
  enBody: string;
  files: string[];
};

const previousWorkRows: WorkSeed[] = [
  {
    n: 31,
    sort: 1,
    year: 2024,
    location: 'Cairo',
    featured: true,
    arSlug: 'تمديد-كابلات-مكاتب',
    enSlug: 'office-cabling',
    arTitle: 'تمديد كابلات لمكاتب إدارية',
    enTitle: 'Office floor cabling',
    arSummary: 'كابلات Cat6A ووجهات ومسارات لأدوار المكاتب، مع اختبار كل نقطة قبل التسليم.',
    enSummary: 'Cat6A runs, outlets, and pathways for office floors, with every point tested before handover.',
    arBody: '<p>امتد التنفيذ على أدوار إدارية: سحب كابل Cat6A داخل المسارات، تركيب الوجهات عند محطات العمل، وربط كل نقطة بخزانة الدور.</p><h2>نطاق العمل</h2><ul><li>كابل جملة نحاس للأدوار</li><li>وجهات ومخارج في محطات العمل</li><li>اختبار النقاط ومخطط الربط عند التسليم</li></ul>',
    enBody: '<p>The job covered office floors: Cat6A pulled through the pathways, outlets at the desks, and every point landed in the floor cabinet.</p><h2>Scope</h2><ul><li>Bulk copper for the floors</li><li>Outlets at the workstations</li><li>Point testing and a connection schedule at handover</li></ul>',
    files: ['p-cat6a-u.jpg', 'p-face.jpg', 'p-duct.jpg', 'p-cat6a-s.jpg'],
  },
  {
    n: 36,
    sort: 2,
    year: 2025,
    location: 'October City',
    featured: true,
    arSlug: 'تغطية-لاسلكية',
    enSlug: 'wireless-coverage',
    arTitle: 'تغطية لاسلكية للمجمع',
    enTitle: 'Wireless coverage for the site',
    arSummary: 'نقاط وصول للمكاتب والممرات، بسعة تكفي أجهزة الموظفين والزوار.',
    enSummary: 'Access points for offices and corridors, with room for staff devices and visitors.',
    arBody: '<p>وُزعت نقاط الوصول لتغطية المكاتب والممرات، مع سعة لأجهزة الموظفين والزوار من دون تداخل بين المناطق.</p><h2>نطاق العمل</h2><ul><li>نقاط وصول داخلية للمكاتب</li><li>تغطية الممرات والمناطق المفتوحة</li><li>ربط النقاط بسويتشات الطوابق</li></ul>',
    enBody: '<p>Access points were placed for the offices and corridors, with capacity for staff and visitors and without the zones overlapping.</p><h2>Scope</h2><ul><li>Indoor access points for the offices</li><li>Coverage for corridors and open areas</li><li>Each point tied back to the floor switches</li></ul>',
    files: ['p-ap771.jpg', 'p-rap62.jpg', 'slide-huawei.webp'],
  },
  {
    n: 37,
    sort: 3,
    year: 2024,
    location: 'New Capital',
    featured: true,
    arSlug: 'سويتشات-المبنى',
    enSlug: 'building-switches',
    arTitle: 'سويتشات قلب المبنى',
    enTitle: 'Building switch core',
    arSummary: 'سويتش توزيع وسويتشات طرف لتقسيم حركة الأقسام وربط الخزائن.',
    enSummary: 'A distribution switch and access switches to separate departments and tie the cabinets together.',
    arBody: '<p>بُني قلب الشبكة من سويتش توزيع وسويتشات طرف، وقُسمت الحركة بين الأقسام قبل ربط الخزائن ببعضها.</p><h2>نطاق العمل</h2><ul><li>سويتش توزيع للقلب</li><li>سويتشات طرف للأدوار</li><li>فصل حركة الأقسام</li></ul>',
    enBody: '<p>The network core was a distribution switch plus access switches, with department traffic separated before the cabinets were linked.</p><h2>Scope</h2><ul><li>Core distribution switch</li><li>Access switches on the floors</li><li>Department traffic kept apart</li></ul>',
    files: ['p-nbs5500.jpg', 'p-nbs48.jpg', 'p-es220.jpg'],
  },
  {
    n: 38,
    sort: 4,
    year: 2023,
    location: 'Alexandria',
    featured: false,
    arSlug: 'تامين-الشبكة',
    enSlug: 'edge-security',
    arTitle: 'تأمين طرفية الشبكة',
    enTitle: 'Network edge security',
    arSummary: 'جدار ناري على مدخل الشبكة، مع فصل مسار الموظفين عن الضيوف.',
    enSummary: 'A firewall on the network edge, with staff and guest paths kept apart.',
    arBody: '<p>وُضع جدار ناري على مدخل الشبكة، وفُصل مسار الموظفين عن مسار الضيوف مع سياسات للخروج إلى الإنترنت.</p><h2>نطاق العمل</h2><ul><li>جدار ناري على الطرفية</li><li>فصل شبكة الموظفين عن الضيوف</li><li>سياسات للوصول إلى الإنترنت</li></ul>',
    enBody: '<p>A firewall sits on the network edge, with the staff path separated from guests and policies for internet access.</p><h2>Scope</h2><ul><li>Firewall at the edge</li><li>Staff and guest networks separated</li><li>Policies for internet access</li></ul>',
    files: ['slide-fortinet.webp', 'slide-sophos.webp'],
  },
  {
    n: 39,
    sort: 5,
    year: 2023,
    location: 'Nasr City',
    featured: false,
    arSlug: 'سنترال-المكاتب',
    enSlug: 'office-phones',
    arTitle: 'سنترال وهواتف المكاتب',
    enTitle: 'Office phones and PBX',
    arSummary: 'سنترال IP وهواتف للموظفين، مع تحويل المكالمات داخل المقر.',
    enSummary: 'An IP PBX and desk phones, with calls transferred inside the office.',
    arBody: '<p>رُكب سنترال IP وهواتف للموظفين، مع تحويل المكالمات داخل المقر وأرقام داخلية للأقسام.</p><h2>نطاق العمل</h2><ul><li>سنترال IP للمقر</li><li>هواتف على المكاتب</li><li>تحويل داخلي بين الأقسام</li></ul>',
    enBody: '<p>An IP PBX and desk phones were installed, with calls transferred inside the office and extensions for each department.</p><h2>Scope</h2><ul><li>IP PBX for the office</li><li>Phones on the desks</li><li>Internal transfer between departments</li></ul>',
    files: ['slide-grandstream.webp'],
  },
  {
    n: 46,
    sort: 6,
    year: 2022,
    location: 'Giza',
    featured: false,
    arSlug: 'شبكة-فرع',
    enSlug: 'branch-network',
    arTitle: 'شبكة فرع صغير',
    enTitle: 'Small branch network',
    arSummary: 'راوتر وسويتشات طرفية لفرع، مع ربطه بشبكة المقر.',
    enSummary: 'A router and access switches for a branch, linked back to the head office.',
    arBody: '<p>جُهز فرع صغير براوتر وسويتشات طرفية، ثم رُبط بالمقر حتى تعمل الأجهزة على الشبكة نفسها.</p><h2>نطاق العمل</h2><ul><li>راوتر للفرع</li><li>سويتشات مكتبية للأجهزة</li><li>ربط الفرع بشبكة المقر</li></ul>',
    enBody: '<p>A small branch was fitted with a router and access switches, then linked to the head office so devices share one network.</p><h2>Scope</h2><ul><li>Router for the branch</li><li>Desktop switches for the devices</li><li>Link from the branch back to head office</li></ul>',
    files: ['p-eg406.jpg', 'p-es08.jpg', 'p-es05.jpg'],
  },
  {
    n: 47,
    sort: 7,
    year: 2021,
    location: 'Cairo',
    featured: false,
    arSlug: 'تنظيم-الكابلات',
    enSlug: 'cabinet-cabling',
    arTitle: 'تنظيم كابلات الخزائن',
    enTitle: 'Cabinet cable management',
    arSummary: 'منظم كابلات ووجهات داخل خزائن الاتصال، حتى يسهل تتبع كل نقطة.',
    enSummary: 'Cable managers and faceplates inside the network cabinets, so each point stays easy to trace.',
    arBody: '<p>رُتبت الكابلات داخل الخزائن بمنظم للرف، ورُكبت الوجهات عند المخارج حتى يبقى مسار كل نقطة واضحًا عند الصيانة.</p><h2>نطاق العمل</h2><ul><li>منظم كابلات للرف</li><li>وجهات عند مخارج المكاتب</li><li>ترتيب المسارات داخل الخزانة</li></ul>',
    enBody: '<p>Cables inside the cabinets were dressed with a rack manager, and faceplates were fitted at the outlets so each run stays clear during maintenance.</p><h2>Scope</h2><ul><li>Rack cable manager</li><li>Faceplates at the desk outlets</li><li>Pathways dressed inside the cabinet</li></ul>',
    files: ['p-duct.jpg', 'p-face.jpg'],
  },
];

async function previousWorks(photos: Record<string, { id: string } | undefined>) {
  const fields = ['slug', 'title', 'summary', 'body', 'seoTitle', 'seoDescription'];
  for (const row of previousWorkRows) {
    const project = await prisma.project.upsert({
      where: { id: id(row.n) },
      update: { kind: 'PREVIOUS_WORK', featured: row.featured, sortOrder: row.sort, year: row.year, location: row.location },
      create: { id: id(row.n), kind: 'PREVIOUS_WORK', featured: row.featured, sortOrder: row.sort, year: row.year, location: row.location },
    });
    await translation('projectTranslation', 'projectId', project.id, 'ar', {
      slug: row.arSlug,
      title: row.arTitle,
      summary: row.arSummary,
      body: row.arBody,
      seoTitle: row.arTitle,
      seoDescription: row.arSummary,
    }, fields);
    await translation('projectTranslation', 'projectId', project.id, 'en', {
      slug: row.enSlug,
      title: row.enTitle,
      summary: row.enSummary,
      body: row.enBody,
      seoTitle: row.enTitle,
      seoDescription: row.enSummary,
    }, fields);
    const shots = row.files.flatMap((file) => {
      const shot = photos[file];
      return shot ? [shot] : [];
    });
    if (!shots.length) continue;
    await prisma.projectMedia.deleteMany({ where: { projectId: project.id } });
    for (const [index, shot] of shots.entries()) {
      await prisma.projectMedia.create({
        data: { projectId: project.id, mediaId: shot.id, isPrimary: index === 0, sortOrder: index },
      });
    }
  }
}

async function catalogPhotos() {
  const catalogDir = path.resolve(dirname(fileURLToPath(import.meta.url)), '../../../assets/catalog');
  const photos: Record<string, { id: string }> = {};
  for (const fileName of await readdir(catalogDir)) {
    if (!/\.(png|jpe?g|webp)$/i.test(fileName)) continue;
    const existing = await prisma.mediaAsset.findUnique({ where: { storageKey: photoKey(fileName) }, select: { id: true } });
    photos[fileName] = existing ?? await importPhoto(fileName);
  }
  return photos;
}

async function main() {
  if (process.argv.includes('--nav-only')) {
    await categoriesTree();
    await navigation();
    console.log('Navigation seed completed.');
    return;
  }
  if (process.argv.includes('--works-only')) {
    await previousWorks(await catalogPhotos());
    console.log('Previous work seed completed.');
    return;
  }
  await roles();
  await prisma.companySettings.upsert({
    where: { id: 'default' },
    update: { defaultCurrency: 'EGP', timezone: 'Africa/Cairo' },
    create: {
      id: 'default',
      defaultCurrency: 'EGP',
      timezone: 'Africa/Cairo',
      translations: {
        create: [
          {
            locale: 'ar',
            companyName: 'الصقر',
            greeting: 'مرحباً بك. هذا نص تجريبي يمكن تعديله من لوحة التحكم.',
            offlineMessage: 'فريق الدعم غير متصل حالياً. هذا النص تجريبي.',
            footerNote: 'محتوى تجريبي — استبدل هذا النص من لوحة التحكم.',
          },
          {
            locale: 'en',
            companyName: 'ALSAKR',
            greeting: 'Welcome. This demo text can be edited in the dashboard.',
            offlineMessage: 'Support is currently offline. This is demo text.',
            footerNote: 'Demo content — replace this text from the dashboard.',
          },
        ],
      },
    },
  });

  const pages = [
    ['about', 'about', 'من نحن', 'About', 'الصقر كتالوج لمعدات الشبكات والبنية التحتية: سويتشات، كابلات نحاس وألياف، جدران نارية، واي فاي، راوترات، وسنترالات وهواتف IP. تصفح المنتج ثم أرسل استفسارك. الشراء لا يتم من الصفحة.', 'ALSAKR is a catalog of business networking equipment: switches, copper and fiber cabling, firewalls, Wi-Fi, routers, and IP phones. Browse a product, then send an inquiry. Nothing is purchased on the page.'],
    ['privacy', 'privacy', 'الخصوصية', 'Privacy', 'نص خصوصية تجريبي وليس سياسة قانونية معتمدة.', 'Demo privacy text. This is not an approved legal policy.'],
    ['contact', 'contact', 'اتصل بنا', 'Contact', 'أرسل رسالة وسنراجعها من لوحة التحكم. هذه صفحة تجريبية.', 'Send a message for the dashboard inbox. This page is demo content.'],
  ] as const;
  for (const [key, slug, arTitle, enTitle, arBody, enBody] of pages) {
    const page = await prisma.page.upsert({ where: { key }, update: {}, create: { key } });
    const fields = ['slug', 'title', 'body', 'seoTitle', 'seoDescription'];
    const arPrivacy = serializePrivacyPage(privacyPageDefaults('ar'));
    const enPrivacy = serializePrivacyPage(privacyPageDefaults('en'));
    const arSeo = key === 'about' ? 'كتالوج الصقر لمعدات الشبكات والكابلات والحماية والاتصالات. للعرض والاستفسار.' : key === 'privacy' ? privacyPageDefaults('ar').lead : arBody;
    const enSeo = key === 'about' ? 'ALSAKR catalog of networking, cabling, security and voice equipment. For viewing and inquiry.' : key === 'privacy' ? privacyPageDefaults('en').lead : enBody;
    const arStored = key === 'about' ? aboutPageBody('ar') : key === 'privacy' ? arPrivacy : `<p>${arBody}</p>`;
    const enStored = key === 'about' ? aboutPageBody('en') : key === 'privacy' ? enPrivacy : `<p>${enBody}</p>`;
    await translation('pageTranslation', 'pageId', page.id, 'ar', { slug, title: arTitle, body: arStored, seoTitle: arTitle, seoDescription: arSeo }, fields);
    await translation('pageTranslation', 'pageId', page.id, 'en', { slug, title: enTitle, body: enStored, seoTitle: enTitle, seoDescription: enSeo }, fields);
  }

  const image = await demoImage('demo-product-image', 'DEMO');
  const catalogDir = path.resolve(dirname(fileURLToPath(import.meta.url)), '../../../assets/catalog');
  const photos: Record<string, { id: string; storageKey: string }> = {};
  for (const fileName of await readdir(catalogDir)) {
    if (!/\.(png|jpe?g|webp)$/i.test(fileName)) continue;
    photos[fileName] = await importPhoto(fileName);
  }
  const mediaUrl = (fileName: string, width: 480 | 960 | 1600) => `/media/${photos[fileName]?.storageKey}/w${width}.webp`;

  const sections = ['hero', 'about_preview', 'featured_products', 'services', 'projects', 'gallery'] as const;
  for (const [index, type] of sections.entries()) {
    const sectionId = id(100 + index);
    await prisma.homeSection.upsert({
      where: { id: sectionId },
      update: { type, sortOrder: index, enabled: true },
      create: { id: sectionId, type, sortOrder: index, enabled: true },
    });
    for (const locale of ['ar', 'en'] as const) {
      const ar = locale === 'ar';
      const slide = (title: string, subtitle: string, ctaLabel: string, ctaHref: string, logoFile: string, imageFile: string, imageAlt: string) => ({
        title,
        subtitle,
        ctaLabel,
        ctaHref,
        logoUrl: mediaUrl(logoFile, 960),
        logoAlt: title,
        mediaId: photos[imageFile]?.id,
        imageUrl: mediaUrl(imageFile, 1600),
        imageAlt,
      });
      const brandLogos = [
        ['Aruba', 'brand-aruba.png'],
        ['eKit', 'brand-ekit.png'],
        ['FiberMe', 'brand-fiberme.jpg'],
        ['Fortinet', 'brand-fortinet.png'],
        ['Grandstream', 'brand-grandstream.png'],
        ['Premium Line', 'brand-premium.png'],
        ['ProLink', 'brand-prolink.jpg'],
        ['ProRack', 'brand-prorack.webp'],
        ['Ruijie', 'brand-ruijie.png'],
        ['Schneider', 'brand-schneider.png'],
        ['Sophos', 'brand-sophos.png'],
        ['TP-Link', 'brand-tplink.png'],
        ['Yealink', 'brand-yealink.jpg'],
        ['Yeastar', 'brand-yeastar.png'],
      ].map(([name, file]) => ({ name, imageUrl: mediaUrl(file, 480) }));
      const tiles = [
        [ar ? 'سويتشات' : 'Switches', '/products?category=switches', 'cat-switches.png'],
        [ar ? 'حماية' : 'Firewalls', '/products?category=security', 'cat-firewalls.png'],
        [ar ? 'راوترات' : 'Routers', '/products?category=routers', 'cat-routers.png'],
        [ar ? 'واي فاي' : 'Wi-Fi', '/products?category=wifi', 'cat-wifi.png'],
        [ar ? 'اتصالات' : 'VoIP', '/products?category=voice', 'cat-voip.png'],
        [ar ? 'كابلات نحاس' : 'Copper', '/products?category=cabling', 'cat-cabling.png'],
        [ar ? 'ألياف' : 'Fiber', '/products?category=cabling', 'cat-fiber.png'],
        [ar ? 'ركّات' : 'Racks', '/products?category=cabling', 'cat-racks.png'],
        [ar ? 'طاقة' : 'Power', '/products', 'cat-power.png'],
        [ar ? 'فيديو' : 'Video', '/products', 'cat-video.png'],
      ].map(([title, href, file]) => ({ title, href, imageUrl: mediaUrl(file, 480) }));
      const content = {
        eyebrow: ar ? 'محتوى تجريبي' : 'Demo content',
        title: ar ? 'الصقر' : 'ALSAKR',
        body: ar ? 'استبدل هذا النص من لوحة التحكم بعد إدخال بيانات الشركة.' : 'Replace this text from the dashboard after the company provides its information.',
        primaryCtaLabel: ar ? 'استعرض المنتجات' : 'View products',
        primaryCtaHref: '/products',
        secondaryCtaLabel: ar ? 'تواصل معنا' : 'Contact us',
        secondaryCtaHref: '/contact',
        ...(type === 'about_preview'
          ? {
              title: ar ? 'شبكات وبنية تحتية' : 'Networks and infrastructure',
              body: ar
                ? 'كتالوج تجريبي لعرض معدات الشبكات والكابلات والحماية والاتصالات. ليست بيانات معتمدة للشركة، ويمكن استبدالها من لوحة التحكم.'
                : 'Sample catalog of networking equipment, cabling, security and voice. This is not approved company information and can be replaced from the dashboard.',
            }
          : {}),
        ...(type === 'featured_products' ? { title: ar ? 'الأكثر طلباً' : 'Popular products', limit: 10 } : {}),
        ...(type === 'services' ? { title: ar ? 'الحلول' : 'Solutions' } : {}),
        ...(type === 'projects' ? { title: ar ? 'المشروعات' : 'Projects' } : {}),
        ...(type === 'gallery' ? { title: ar ? 'معرض الصور' : 'Gallery' } : {}),
        ...(type === 'hero'
          ? {
              title: ar ? 'معدات الشبكات للشركات' : 'Business networking equipment',
              body: ar ? 'كتالوج تجريبي لسويتشات وكابلات وحماية واتصالات. استبدله من لوحة التحكم.' : 'Sample catalog of switches, cabling, security and voice. Replace it from the dashboard.',
              brands: brandLogos.map((brand) => brand.name),
              brandLogos,
              tiles,
              slides: [
                slide(ar ? 'شبكات Huawei eKit الذكية' : 'Huawei eKit Smart Networks', ar ? 'سويتشات وواي فاي 6 وراوترات للشركات' : 'Enterprise switches, Wi-Fi 6 and routers', ar ? 'استعرض eKit' : 'Explore eKit', '/products?category=wifi', 'logo-ekit.webp', 'slide-huawei.webp', ar ? 'أجهزة Huawei eKit' : 'Huawei eKit devices'),
                slide(ar ? 'جدران Fortinet النارية' : 'Fortinet Next-Gen Firewalls', ar ? 'حماية الشبكات من التهديدات' : 'AI-powered security and threat defense', ar ? 'استعرض الحماية' : 'View firewalls', '/products?category=security', 'logo-fortinet.webp', 'slide-fortinet.webp', ar ? 'أجهزة Fortinet' : 'Fortinet firewalls'),
                slide(ar ? 'حماية Sophos المتزامنة' : 'Synchronized Security. Automated Defense.', ar ? 'جدران نارية وحماية للأطراف' : 'Next-generation firewalls for the business', ar ? 'استعرض الحماية' : 'View security', '/products?category=security', 'logo-sophos.webp', 'slide-sophos.webp', ar ? 'أجهزة Sophos' : 'Sophos appliances'),
                slide(ar ? 'اتصالات Grandstream الموحدة' : 'Grandstream Unified VoIP', ar ? 'سنترالات وهواتف وبوابات IP' : 'IP PBX systems, HD phones and gateways', ar ? 'استعرض الاتصالات' : 'View voice', '/products?category=voice', 'logo-grandstream.webp', 'slide-grandstream.webp', ar ? 'أجهزة Grandstream' : 'Grandstream voice devices'),
              ],
            }
          : {}),
      };
      await prisma.homeSectionTranslation.upsert({
        where: { sectionId_locale: { sectionId, locale } },
        update: { content, status: 'PUBLISHED', publishedContent: content, publishedAt: new Date() },
        create: { sectionId, locale, content, status: 'PUBLISHED', publishedContent: content, publishedAt: new Date() },
      });
    }
  }

  await prisma.homeSection.deleteMany({ where: { type: 'contact_cta' } });

  const categoryIds = await categoriesTree();

  const products = [
    [11, 1, 'p-es220.jpg', 'rg-es220gs-lp', '9305.00', true, 'سويتش Ruijie Reyee RG-ES220GS-LP سعة 20 منفذ جيجابت PoE+ بقدرة 130 واط', 'Ruijie Reyee RG-ES220GS-LP 20-Port Gigabit PoE+ Switch, 130W', '20 منفذ جيجابت وإدارة سحابية وقدرة PoE حتى 130 واط.', '20 Gigabit ports, cloud management and 130W PoE.'],
    [12, 1, 'p-nbs48.jpg', 'rg-nbs3100-48gt4sfp-p', '30254.00', true, 'سويتش Ruijie Reyee RG-NBS3100-48GT4SFP-P-V2 سعة 52 منفذ PoE+ بقدرة 370 واط', 'Ruijie Reyee RG-NBS3100-48GT4SFP-P-V2 52-Port PoE+ Switch, 370W', '48 منفذ جيجابت و4 منافذ SFP وقدرة PoE حتى 370 واط.', '48 Gigabit ports, 4 SFP uplinks and 370W PoE.'],
    [13, 1, 'p-es228.jpg', 'rg-es228gs-lp', '13211.00', true, 'سويتش Ruijie Reyee RG-ES228GS-LP سعة 28 منفذ جيجابت PoE+ بقدرة 250 واط', 'Ruijie Reyee RG-ES228GS-LP 28-Port Gigabit PoE+ Switch, 250W', 'سويتش ذكي بإدارة سحابية وقدرة PoE حتى 250 واط.', 'Cloud-managed smart switch with 250W PoE.'],
    [14, 1, 'p-nbs5500.jpg', 'rg-nbs5500-12xs', '41918.00', true, 'سويتش Ruijie Reyee RG-NBS5500-12XS سعة 12 منفذ 10G SFP+', 'Ruijie Reyee RG-NBS5500-12XS 12-Port 10G SFP+ Switch', '12 منفذ 10G SFP+ من الطبقة الثالثة.', '12-port 10G SFP+ Layer 3 switch.'],
    [15, 1, 'p-es08.jpg', 'rg-es08f', '595.00', true, 'سويتش Ruijie Reyee RG-ES08F سعة 8 منافذ 10/100', 'Ruijie Reyee RG-ES08F 8-Port 10/100 Desktop Switch', 'سويتش مكتبي غير مُدار بثمانية منافذ.', 'Unmanaged 8-port desktop switch.'],
    [16, 1, 'p-es05.jpg', 'rg-es05f', '422.00', true, 'سويتش Ruijie Reyee RG-ES05F سعة 5 منافذ 10/100', 'Ruijie Reyee RG-ES05F 5-Port 10/100 Desktop Switch', 'سويتش مكتبي غير مُدار بخمسة منافذ.', 'Unmanaged 5-port desktop switch.'],
    [17, 2, 'p-face.jpg', 'premium-line-face-plate', '53.00', false, 'وجه توصيل Premium Line Euro II بمنفذ واحد أبيض', 'Premium Line Euro II 1-Port Faceplate, White', 'وجه 86×86 بمدخل مائل وغالق للمنفذ.', '86×86 angled faceplate with a shuttered port.'],
    [18, 2, 'p-duct.jpg', 'premium-line-cable-management', '466.00', false, 'منظم كابلات Premium Line مقاس 1U لرف 19 بوصة', 'Premium Line 1U 19-inch Cable Management', 'منظم بلاستيكي لرف 19 بوصة.', 'Plastic 1U manager for a 19-inch rack.'],
    [19, 2, 'p-cat6a-s.jpg', 'premium-line-cat6a-sftp', '34835.00', true, 'كابل Premium Line Cat.6A S/FTP بكرة 500 متر', 'Premium Line Cat.6A S/FTP Cable, 500m', 'كابل تركيب Cat.6A محمي، بكرة 500 متر.', 'Shielded Cat.6A installation cable, 500m reel.'],
    [20, 2, 'p-cat6a-u.jpg', 'premium-line-cat6a-uftp', '28931.00', false, 'كابل Premium Line Cat.6A U/FTP بكرة 500 متر', 'Premium Line Cat.6A U/FTP Cable, 500m', 'كابل تركيب Cat.6A، بكرة 500 متر.', 'Cat.6A installation cable, 500m reel.'],
    [21, 1, 'p-nbs24.jpg', 'rg-nbs3100-24gt4sfp', '15600.00', true, 'سويتش Ruijie Reyee RG-NBS3100-24GT4SFP-V2 سعة 28 منفذ', 'Ruijie Reyee RG-NBS3100-24GT4SFP-V2 28-Port Gigabit Switch', '24 منفذ جيجابت و4 منافذ SFP.', '24 Gigabit ports and 4 SFP uplinks.'],
    [22, 3, 'slide-fortinet.webp', 'fortigate-40f', '24500.00', false, 'جدار ناري Fortinet FortiGate', 'Fortinet FortiGate Firewall', 'مجموعة جدران Fortinet النارية. السعر عينة تجريبية.', 'Fortinet firewall lineup. Sample price.'],
    [23, 4, 'slide-grandstream.webp', 'grandstream-voip', '2850.00', false, 'هواتف وسنترال Grandstream', 'Grandstream IP Phones and PBX', 'هواتف IP وسنترال وبوابات. السعر عينة تجريبية.', 'IP phones, PBX and gateways. Sample price.'],
    [24, 5, 'p-ap771.jpg', 'huawei-ap771', '12500.00', false, 'نقطة وصول Huawei eKitEngine AP771 خارجية واي فاي 7', 'Huawei eKitEngine AP771 Outdoor Wi-Fi 7 Access Point', 'نقطة وصول خارجية. السعر عينة تجريبية.', 'Outdoor access point. Sample price.'],
    [25, 5, 'p-rap62.jpg', 'rg-rap62-od', '6400.00', false, 'نقطة وصول Ruijie Reyee RG-RAP62-OD واي فاي 6', 'Ruijie Reyee RG-RAP62-OD Wi-Fi 6 Access Point', 'نقطة وصول داخلية أو خارجية. السعر عينة تجريبية.', 'Indoor or outdoor access point. Sample price.'],
    [26, 6, 'p-eg406.jpg', 'rg-eg406xs', '9800.00', false, 'راوتر Ruijie Reyee RG-EG406XS متعدد الجيجابت', 'Ruijie Reyee RG-EG406XS Multi-Gigabit Router', 'راوتر سحابي. السعر عينة تجريبية.', 'Cloud-managed router. Sample price.'],
  ] as const;

  for (const [n, categoryN, artKey, slug, price, featured, arName, enName, arSummary, enSummary] of products) {
    const product = await prisma.product.upsert({
      where: { id: id(n) },
      update: { price, currency: 'EGP', showPrice: true, featured, categoryId: categoryIds[categoryN], sortOrder: n },
      create: { id: id(n), price, currency: 'EGP', showPrice: true, featured, categoryId: categoryIds[categoryN], sortOrder: n },
    });
    const fields = ['slug', 'name', 'summary', 'description', 'specs', 'seoTitle', 'seoDescription'];
    const specsAr = [{ label: 'الحالة', value: 'بيانات تجريبية' }];
    const specsEn = [{ label: 'Status', value: 'Demo data' }];
    await translation('productTranslation', 'productId', product.id, 'ar', {
      slug,
      name: arName,
      summary: arSummary,
      description: `<p>${arSummary}</p><p>${sampleNote.ar}</p>`,
      specs: specsAr,
      seoTitle: arName.slice(0, 70),
      seoDescription: 'منتج تجريبي للعرض فقط.',
    }, fields);
    await translation('productTranslation', 'productId', product.id, 'en', {
      slug,
      name: enName,
      summary: enSummary,
      description: `<p>${enSummary}</p><p>${sampleNote.en}</p>`,
      specs: specsEn,
      seoTitle: enName.slice(0, 70),
      seoDescription: 'Display-only demo product.',
    }, fields);
    await prisma.productMedia.deleteMany({ where: { productId: product.id } });
    await prisma.productMedia.create({
      data: { productId: product.id, mediaId: photos[artKey].id, isPrimary: true },
    });
  }

  const services = [
    [20, 'structured-cabling', 'كابلات منظمة وألياف', 'Structured cabling and fiber', 'تمديد الكابلات والألياف للمكاتب. وصف تجريبي.', 'Office copper and fiber cabling. Demo description.'],
    [21, 'switching-wifi', 'السويتشات والشبكات اللاسلكية', 'Switching and Wi-Fi', 'تصميم شبكة سويتشات ونقاط وصول. وصف تجريبي.', 'Switch and access-point network design. Demo description.'],
    [22, 'network-security', 'الجدران النارية والحماية', 'Firewalls and security', 'تأمين الطرفيات والشبكات. وصف تجريبي.', 'Network and endpoint protection. Demo description.'],
    [23, 'ip-telephony', 'السنترالات وهواتف IP', 'IP telephony', 'هواتف وسنترالات للمكاتب. وصف تجريبي.', 'Office phones and PBX systems. Demo description.'],
    [24, 'video-surveillance', 'كاميرات المراقبة والتسجيل', 'Cameras and recording', 'كاميرات وتسجيل للمواقع. وصف تجريبي.', 'Site cameras and recording. Demo description.'],
  ] as const;
  for (const [n, slug, arName, enName, arSummary, enSummary] of services) {
    const service = await prisma.service.upsert({
      where: { id: id(n) },
      update: { featured: true, sortOrder: n },
      create: { id: id(n), featured: true, sortOrder: n },
    });
    const fields = ['slug', 'name', 'summary', 'body', 'seoTitle', 'seoDescription'];
    await translation('serviceTranslation', 'serviceId', service.id, 'ar', { slug, name: arName, summary: arSummary, body: `<p>${arSummary} للاستفسار فقط، ويمكن استبدال النص من لوحة التحكم.</p>`, seoTitle: arName, seoDescription: 'خدمة تجريبية.' }, fields);
    await translation('serviceTranslation', 'serviceId', service.id, 'en', { slug, name: enName, summary: enSummary, body: `<p>${enSummary} Inquiry only. Replace this text from the dashboard.</p>`, seoTitle: enName, seoDescription: 'Demo service.' }, fields);
    const coverFile = {
      'structured-cabling': 'p-cat6a-u.jpg',
      'switching-wifi': 'p-es220.jpg',
      'network-security': 'slide-fortinet.webp',
      'ip-telephony': 'slide-grandstream.webp',
    }[slug];
    const cover = coverFile ? photos[coverFile] : undefined;
    if (cover && (await prisma.serviceMedia.count({ where: { serviceId: service.id } })) === 0) {
      await prisma.serviceMedia.create({ data: { serviceId: service.id, mediaId: cover.id, isPrimary: true } });
    }
  }

  const projectRows = [
    [30, 'مشروع-تجريبي', 'demo-project', 'مشروع تجريبي', 'Demo project', 'لا يمثل عملاً منفذاً.', 'This does not represent completed work.', 'slide-huawei.webp'],
    [32, 'كابلات-تجريبية', 'demo-cabling', 'كابلات تجريبية', 'Demo cabling', 'نموذج لتمديد كابلات. ليس مشروعًا منفذًا.', 'Sample cabling layout. Not a completed project.', 'p-cat6a-u.jpg'],
    [33, 'سويتشات-تجريبية', 'demo-switching', 'سويتشات تجريبية', 'Demo switching', 'نموذج لشبكة سويتشات. ليس مشروعًا منفذًا.', 'Sample switch network. Not a completed project.', 'p-es220.jpg'],
    [34, 'حماية-تجريبية', 'demo-security', 'حماية تجريبية', 'Demo security', 'نموذج لحماية الشبكة. ليس مشروعًا منفذًا.', 'Sample network protection. Not a completed project.', 'slide-fortinet.webp'],
    [35, 'اتصالات-تجريبية', 'demo-telephony', 'اتصالات تجريبية', 'Demo telephony', 'نموذج لهواتف وسنترال. ليس مشروعًا منفذًا.', 'Sample phones and PBX. Not a completed project.', 'slide-grandstream.webp'],
  ] as const;
  for (const [n, arSlug, enSlug, arTitle, enTitle, arSummary, enSummary, coverFile] of projectRows) {
    const project = await prisma.project.upsert({
      where: { id: id(n) },
      update: { kind: 'PROJECT', featured: true, sortOrder: n },
      create: { id: id(n), kind: 'PROJECT', featured: true, sortOrder: n },
    });
    const projectFields = ['slug', 'title', 'summary', 'body', 'seoTitle', 'seoDescription'];
    await translation('projectTranslation', 'projectId', project.id, 'ar', { slug: arSlug, title: arTitle, summary: arSummary, body: `<p>${arSummary} للاستفسار فقط، ويمكن استبدال النص من لوحة التحكم.</p>`, seoTitle: arTitle, seoDescription: 'مشروع تجريبي.' }, projectFields);
    await translation('projectTranslation', 'projectId', project.id, 'en', { slug: enSlug, title: enTitle, summary: enSummary, body: `<p>${enSummary} Inquiry only. Replace this text from the dashboard.</p>`, seoTitle: enTitle, seoDescription: 'Demo project.' }, projectFields);
    const cover = photos[coverFile];
    if (cover && (await prisma.projectMedia.count({ where: { projectId: project.id } })) === 0) {
      await prisma.projectMedia.create({ data: { projectId: project.id, mediaId: cover.id, isPrimary: true } });
    }
  }

  await previousWorks(photos);

  const albumRows = [
    [40, 'ألبوم-تجريبي', 'demo-album', 'ألبوم تجريبي', 'Demo album', 'صور تجريبية للعرض. ليست موقعًا منفذًا.', 'Demo photos for display. Not a completed site.', ['slide-huawei.webp', 'p-ap771.jpg', 'p-rap62.jpg', 'p-eg406.jpg']],
    [41, 'صور-كابلات', 'demo-cabling-photos', 'صور كابلات تجريبية', 'Demo cabling photos', 'صور تجريبية للكابلات. ليست مشروعًا منفذًا.', 'Demo cabling photos. Not a completed project.', ['p-cat6a-u.jpg', 'p-cat6a-s.jpg', 'p-face.jpg', 'p-duct.jpg']],
    [42, 'صور-سويتشات', 'demo-switching-photos', 'صور سويتشات تجريبية', 'Demo switch photos', 'صور تجريبية للسويتشات. ليست مشروعًا منفذًا.', 'Demo switch photos. Not a completed project.', ['p-es220.jpg', 'p-nbs48.jpg', 'p-es228.jpg', 'p-nbs24.jpg', 'p-nbs5500.jpg', 'p-es08.jpg', 'p-es05.jpg']],
    [43, 'صور-حماية', 'demo-security-photos', 'صور حماية تجريبية', 'Demo security photos', 'صور تجريبية للحماية. ليست مشروعًا منفذًا.', 'Demo security photos. Not a completed project.', ['slide-fortinet.webp', 'slide-sophos.webp']],
    [44, 'صور-اتصالات', 'demo-telephony-photos', 'صور اتصالات تجريبية', 'Demo telephony photos', 'صور تجريبية للاتصالات. ليست مشروعًا منفذًا.', 'Demo telephony photos. Not a completed project.', ['slide-grandstream.webp']],
  ] as const;
  for (const [n, , enSlug, arTitle, enTitle, arDescription, enDescription, files] of albumRows) {
    const shots = files.flatMap((file) => (photos[file] ? [photos[file]] : []));
    const cover = shots[0] ?? image;
    const album = await prisma.album.upsert({
      where: { id: id(n) },
      update: { coverMediaId: cover.id, sortOrder: n },
      create: { id: id(n), coverMediaId: cover.id, sortOrder: n },
    });
    const albumFields = ['slug', 'title', 'description', 'seoTitle', 'seoDescription'];
    await translation('albumTranslation', 'albumId', album.id, 'ar', { slug: enSlug, title: arTitle, description: arDescription, seoTitle: arTitle, seoDescription: 'ألبوم تجريبي.' }, albumFields);
    await translation('albumTranslation', 'albumId', album.id, 'en', { slug: enSlug, title: enTitle, description: enDescription, seoTitle: enTitle, seoDescription: 'Demo album.' }, albumFields);
    await prisma.albumMedia.deleteMany({ where: { albumId: album.id, mediaId: image.id } });
    for (const [index, shot] of shots.entries()) {
      await prisma.albumMedia.upsert({
        where: { albumId_mediaId: { albumId: album.id, mediaId: shot.id } },
        update: { sortOrder: index },
        create: { albumId: album.id, mediaId: shot.id, sortOrder: index },
      });
    }
  }

  await navigation();
  console.log('Demo seed completed. Content is labeled as demo and can be edited or archived.');
}

async function categoriesTree() {
  const rows: { n: number; parent: number | null; sort: number; slug: string; ar: string; en: string }[] = [
    { n: 1, parent: 50, sort: 11, slug: 'switches', ar: 'سويتشات', en: 'Switches' },
    { n: 5, parent: 50, sort: 12, slug: 'wifi', ar: 'نقاط الوصول', en: 'Access Points' },
    { n: 6, parent: 50, sort: 13, slug: 'routers', ar: 'راوترات', en: 'Routers' },
    { n: 2, parent: 51, sort: 21, slug: 'cabling', ar: 'كابلات الجملة', en: 'Bulk Cable' },
    { n: 3, parent: 53, sort: 41, slug: 'firewalls', ar: 'جدران نارية', en: 'Firewalls' },
    { n: 4, parent: 57, sort: 81, slug: 'voice', ar: 'الاتصالات IP', en: 'IP Telephony' },
    { n: 50, parent: null, sort: 10, slug: 'networking', ar: 'الشبكات', en: 'Networking' },
    { n: 60, parent: 50, sort: 14, slug: 'mesh-wifi', ar: 'الشبكات المتداخلة', en: 'Mesh & Extenders' },
    { n: 61, parent: 50, sort: 15, slug: 'transceivers', ar: 'وحدات SFP', en: 'SFP & Converters' },
    { n: 62, parent: 50, sort: 16, slug: 'network-adapters', ar: 'كروت الشبكة', en: 'Network Cards' },
    { n: 63, parent: 50, sort: 17, slug: 'poe-injectors', ar: 'حقن PoE', en: 'PoE Injectors' },
    { n: 51, parent: null, sort: 20, slug: 'structured-cabling', ar: 'الكابلات', en: 'Cabling' },
    { n: 64, parent: 51, sort: 22, slug: 'patch-cords', ar: 'كابلات التوصيل', en: 'Patch Cords' },
    { n: 65, parent: 51, sort: 23, slug: 'keystone-jacks', ar: 'المآخذ', en: 'Jacks & Outlets' },
    { n: 66, parent: 51, sort: 24, slug: 'faceplates-boxes', ar: 'أوجه التوصيل', en: 'Faceplates & Boxes' },
    { n: 67, parent: 51, sort: 25, slug: 'patch-panels', ar: 'لوحات التوصيل', en: 'Patch Panels' },
    { n: 68, parent: 51, sort: 26, slug: 'tools-testers', ar: 'الأدوات', en: 'Tools & Testers' },
    { n: 52, parent: null, sort: 30, slug: 'fiber-optic', ar: 'الألياف الضوئية', en: 'Fiber Optic' },
    { n: 69, parent: 52, sort: 31, slug: 'fiber-cable', ar: 'كابلات الألياف', en: 'Fiber Cable' },
    { n: 70, parent: 52, sort: 32, slug: 'fiber-patch-cords', ar: 'وصلات الألياف', en: 'Patch Cords & Pigtails' },
    { n: 71, parent: 52, sort: 33, slug: 'fiber-connectors', ar: 'الموصلات', en: 'Connectors & Adapters' },
    { n: 72, parent: 52, sort: 34, slug: 'fiber-distribution', ar: 'التوزيع', en: 'Distribution & Termination' },
    { n: 53, parent: null, sort: 40, slug: 'security', ar: 'الحماية', en: 'Security' },
    { n: 73, parent: 53, sort: 42, slug: 'ip-cameras', ar: 'كاميرات IP', en: 'IP Cameras' },
    { n: 74, parent: 53, sort: 43, slug: 'hd-cameras', ar: 'كاميرات HD', en: 'HD Cameras' },
    { n: 75, parent: 53, sort: 44, slug: 'smart-cameras', ar: 'كاميرات ذكية', en: 'Smart Cameras' },
    { n: 76, parent: 53, sort: 45, slug: 'recorders', ar: 'أجهزة التسجيل', en: 'Recorders' },
    { n: 77, parent: 53, sort: 46, slug: 'access-control', ar: 'التحكم في الدخول', en: 'Access Control' },
    { n: 54, parent: null, sort: 50, slug: 'power', ar: 'الطاقة و UPS', en: 'Power & UPS' },
    { n: 78, parent: 54, sort: 51, slug: 'ups', ar: 'وحدات UPS', en: 'UPS Units' },
    { n: 79, parent: 54, sort: 52, slug: 'ups-batteries', ar: 'البطاريات', en: 'Batteries' },
    { n: 80, parent: 54, sort: 53, slug: 'pdu-protection', ar: 'وحدات PDU', en: 'PDU & Protection' },
    { n: 81, parent: 54, sort: 54, slug: 'ups-cards', ar: 'كروت الإدارة', en: 'Management Cards' },
    { n: 55, parent: null, sort: 60, slug: 'racks', ar: 'الركّات', en: 'Racks' },
    { n: 82, parent: 55, sort: 61, slug: 'floor-racks', ar: 'ركّات أرضية', en: 'Floor-Standing' },
    { n: 83, parent: 55, sort: 62, slug: 'wall-racks', ar: 'ركّات جدارية', en: 'Wall-Mount' },
    { n: 84, parent: 55, sort: 63, slug: 'rack-accessories', ar: 'ملحقات الركات', en: 'Rack Accessories' },
    { n: 56, parent: null, sort: 70, slug: 'laptops', ar: 'الحواسيب', en: 'Computers & Laptops' },
    { n: 85, parent: 56, sort: 71, slug: 'business-laptops', ar: 'حواسيب الأعمال', en: 'Business' },
    { n: 86, parent: 56, sort: 72, slug: 'gaming-laptops', ar: 'حواسيب الألعاب', en: 'Gaming' },
    { n: 87, parent: 56, sort: 73, slug: 'everyday-laptops', ar: 'الاستخدام اليومي', en: 'Everyday' },
    { n: 88, parent: 56, sort: 74, slug: 'laptop-accessories', ar: 'ملحقات الحاسوب', en: 'Accessories' },
    { n: 57, parent: null, sort: 80, slug: 'more', ar: 'المزيد', en: 'More' },
    { n: 89, parent: 57, sort: 82, slug: 'pa-sound', ar: 'الصوت', en: 'PA & Sound' },
    { n: 90, parent: 57, sort: 83, slug: 'pos-printing', ar: 'نقاط البيع', en: 'POS & Printing' },
    { n: 91, parent: 57, sort: 84, slug: 'electrical-smart', ar: 'الكهرباء الذكية', en: 'Electrical & Smart' },
  ];
  const fields = ['slug', 'name', 'description', 'seoTitle', 'seoDescription'];
  const categoryIds: Record<number, string> = {};
  for (const row of rows) {
    const category = await prisma.category.upsert({
      where: { id: id(row.n) },
      update: { sortOrder: row.sort },
      create: { id: id(row.n), sortOrder: row.sort },
    });
    categoryIds[row.n] = category.id;
    await translation('categoryTranslation', 'categoryId', category.id, 'ar', { slug: row.slug, name: row.ar, description: 'تصنيف تجريبي قابل للحذف.', seoTitle: row.ar, seoDescription: 'تصنيف تجريبي.' }, fields);
    await translation('categoryTranslation', 'categoryId', category.id, 'en', { slug: row.slug, name: row.en, description: 'Removable demo category.', seoTitle: row.en, seoDescription: 'Demo category.' }, fields);
  }
  for (const row of rows) {
    await prisma.category.update({
      where: { id: id(row.n) },
      data: { parentId: row.parent === null ? null : id(row.parent) },
    });
  }
  return categoryIds;
}

async function navigation() {
  await prisma.navItem.deleteMany({ where: { href: { contains: 'category=' } } });
  await prisma.navItem.updateMany({
    where: { parentId: id(300) },
    data: { parentId: null },
  });
  await prisma.navItem.deleteMany({ where: { id: { in: [id(300), id(306)] } } });
  const rows: { n: number; href: string; sort: number; ar: string; en: string }[] = [
    { n: 301, href: '/about', sort: 10, ar: 'من نحن', en: 'About' },
    { n: 310, href: '/products', sort: 20, ar: 'المنتجات', en: 'Products' },
    { n: 302, href: '/services', sort: 30, ar: 'الخدمات', en: 'Services' },
    { n: 303, href: '/projects', sort: 40, ar: 'المشروعات', en: 'Projects' },
    { n: 304, href: '/previous-work', sort: 50, ar: 'أعمال سابقة', en: 'Previous work' },
    { n: 305, href: '/gallery', sort: 60, ar: 'المعرض', en: 'Gallery' },
    { n: 320, href: '/contact', sort: 70, ar: 'اتصل بنا', en: 'Contact' },
  ];
  for (const row of rows) {
    await prisma.navItem.upsert({
      where: { id: id(row.n) },
      update: {
        parentId: null,
        href: row.href,
        sortOrder: row.sort,
        labelAr: row.ar,
        labelEn: row.en,
      },
      create: {
        id: id(row.n),
        parentId: null,
        href: row.href,
        sortOrder: row.sort,
        enabled: true,
        labelAr: row.ar,
        labelEn: row.en,
      },
    });
  }
}

await main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
