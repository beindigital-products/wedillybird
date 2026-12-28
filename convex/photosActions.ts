'use node';

import { v } from 'convex/values';
import { requireUserId } from './lib/identity';
import { internal } from './_generated/api';
import { internalAction, action } from './_generated/server';
import { S3Client, DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type AllowedContentType = (typeof ALLOWED_CONTENT_TYPES)[number];

const EXTENSION: Record<AllowedContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name} on Convex deployment`);
  return value;
}

let cachedClient: S3Client | null = null;
function getS3(): S3Client {
  cachedClient ??= new S3Client({
    region: requireEnv('AWS_REGION'),
    credentials: {
      accessKeyId: requireEnv('AWS_ACCESS_KEY_ID'),
      secretAccessKey: requireEnv('AWS_SECRET_ACCESS_KEY'),
    },
  });
  return cachedClient;
}

function bucketName(): string {
  return requireEnv('S3_BUCKET');
}

function isAllowedContentType(value: string): value is AllowedContentType {
  return (ALLOWED_CONTENT_TYPES as readonly string[]).includes(value);
}

type UploadKind = 'working' | 'original';

async function makeUploadUrl(
  eventId: string,
  contentType: string,
  kind: UploadKind = 'working',
): Promise<{
  uploadUrl: string;
  s3Key: string;
}> {
  if (!isAllowedContentType(contentType)) throw new Error('INVALID_CONTENT_TYPE');
  // `incoming/` : copie de travail (modération, variantes, supprimée à 30 jours).
  // `originals/` : fichier d'origine, conservé avec la photo.
  const prefix = kind === 'original' ? 'originals' : 'incoming';
  const s3Key = `${prefix}/${eventId}/${randomUUID()}.${EXTENSION[contentType]}`;
  const command = new PutObjectCommand({
    Bucket: bucketName(),
    Key: s3Key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(getS3(), command, { expiresIn: 300 });
  return { uploadUrl, s3Key };
}

export const createOwnerS3UploadUrl = action({
  args: {
    eventId: v.id('events'),
    contentType: v.string(),
    kind: v.optional(v.literal('original')),
  },
  handler: async (
    ctx,
    { eventId, contentType, kind },
  ): Promise<{
    uploadUrl: string;
    s3Key: string;
  }> => {
    const requesterId = await requireUserId(ctx);
    await ctx.runQuery(internal.photos.assertOwnerCanUpload, { eventId, requesterId });
    return await makeUploadUrl(eventId, contentType, kind);
  },
});

export const createGuestS3UploadUrl = action({
  args: {
    token: v.string(),
    contentType: v.string(),
    kind: v.optional(v.literal('original')),
  },
  handler: async (
    ctx,
    { token, contentType, kind },
  ): Promise<{
    uploadUrl: string;
    s3Key: string;
  }> => {
    const { eventId } = await ctx.runQuery(internal.photos.assertGuestCanUpload, { token });
    return await makeUploadUrl(eventId, contentType, kind);
  },
});

export const deleteS3Object = internalAction({
  args: { s3Key: v.string() },
  handler: async (_ctx, { s3Key }) => {
    await getS3().send(
      new DeleteObjectCommand({
        Bucket: bucketName(),
        Key: s3Key,
      }),
    );
    return { ok: true as const };
  },
});
