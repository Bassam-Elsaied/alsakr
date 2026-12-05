import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { Locale } from '@alsakr/contracts';
import { env } from '../../env.js';
import { randomToken } from '../../common/crypto.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { jsonSafe } from '../content/json-safe.js';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 8000;

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(page: number, pageSize: number) {
    const [total, items] = await Promise.all([
      this.prisma.mediaAsset.count(),
      this.prisma.mediaAsset.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { translations: true },
      }),
    ]);
    return {
      items: items.map((item) => ({ ...(jsonSafe(item) as Record<string, unknown>), url: `/media/${item.storageKey}/w960.webp` })),
      page,
      pageSize,
      total,
    };
  }

  async upload(file: { buffer: Buffer; size: number; mimetype: string } | undefined, actorId: string) {
    if (!file || file.size <= 0 || file.size > MAX_BYTES) {
      throw new HttpException({ code: 'validation_error', message: 'File is missing or too large' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    if (!detectImage(file.buffer)) {
      throw new HttpException({ code: 'validation_error', message: 'Only JPEG, PNG, WEBP, and GIF images are accepted' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const source = sharp(file.buffer, { failOn: 'error', limitInputPixels: 40_000_000, animated: false });
    const meta = await source.metadata();
    if (!meta.width || !meta.height || meta.width > MAX_DIMENSION || meta.height > MAX_DIMENSION) {
      throw new HttpException({ code: 'validation_error', message: 'Image dimensions are not allowed' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const storageKey = randomToken(18);
    const directory = path.join(env().MEDIA_ROOT, 'public', storageKey);
    const quarantine = path.join(env().MEDIA_ROOT, 'quarantine', storageKey);
    await mkdir(path.dirname(quarantine), { recursive: true });
    await writeFile(quarantine, file.buffer);
    await mkdir(directory, { recursive: true });
    try {
      await sharp(file.buffer).rotate().resize({ width: 2000, withoutEnlargement: true }).webp({ quality: 86 }).toFile(path.join(directory, 'original.webp'));
      for (const width of [480, 960, 1600]) {
        await sharp(file.buffer).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(directory, `w${width}.webp`));
      }
    } catch {
      await rm(directory, { recursive: true, force: true });
      throw new HttpException({ code: 'validation_error', message: 'Image could not be processed' }, HttpStatus.UNPROCESSABLE_ENTITY);
    } finally {
      await rm(quarantine, { force: true });
    }
    const asset = await this.prisma.mediaAsset.create({
      data: {
        storageKey,
        mimeType: 'image/webp',
        sizeBytes: file.size,
        width: meta.width,
        height: meta.height,
        status: 'READY',
        createdById: actorId,
        translations: {
          create: [
            { locale: 'ar', alt: '' },
            { locale: 'en', alt: '' },
          ],
        },
      },
      include: { translations: true },
    });
    await this.audit.record({ actorId, action: 'media.upload', entityType: 'media', entityId: asset.id });
    return { ...(jsonSafe(asset) as Record<string, unknown>), url: `/media/${storageKey}/w960.webp` };
  }

  async updateText(id: string, locale: Locale, alt: string, caption: string | undefined, actorId: string) {
    await this.prisma.mediaTranslation.upsert({
      where: { mediaId_locale: { mediaId: id, locale } },
      update: { alt, caption: caption ?? '' },
      create: { mediaId: id, locale, alt, caption: caption ?? '' },
    });
    await this.audit.record({ actorId, action: 'media.text', entityType: 'media', entityId: id, metadata: { locale } });
    return this.prisma.mediaAsset.findUnique({ where: { id }, include: { translations: true } });
  }

  async remove(id: string, actorId: string) {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id },
      include: { productMedia: true, serviceMedia: true, projectMedia: true, albumMedia: true, albumCovers: true, companyLogos: true },
    });
    if (!asset) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    const sections = await this.prisma.homeSectionTranslation.findMany({ select: { content: true, publishedContent: true } });
    const referenced =
      asset.productMedia.length +
        asset.serviceMedia.length +
        asset.projectMedia.length +
        asset.albumMedia.length +
        asset.albumCovers.length +
        asset.companyLogos.length >
        0 || JSON.stringify(sections).includes(asset.id);
    if (referenced) {
      throw new HttpException({ code: 'conflict', message: 'Media is still in use' }, HttpStatus.CONFLICT);
    }
    await this.prisma.mediaAsset.delete({ where: { id } });
    await rm(path.join(env().MEDIA_ROOT, 'public', asset.storageKey), { recursive: true, force: true });
    await this.audit.record({ actorId, action: 'media.delete', entityType: 'media', entityId: id });
    return { ok: true };
  }
}

function detectImage(buffer: Buffer): boolean {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  if (buffer.length > 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  const gif = buffer.subarray(0, 6).toString('ascii');
  return gif === 'GIF87a' || gif === 'GIF89a';
}
