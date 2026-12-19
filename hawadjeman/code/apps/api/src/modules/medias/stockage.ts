import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';

/**
 * Où vivent les fichiers. La base ne garde que la « clé » (ex. medias/2026/12/abc.webp) ;
 * changer de stockage ne change donc rien au reste de l'application.
 *  - local : un dossier du serveur (développement, ou petit serveur avec sauvegarde du dossier) ;
 *  - s3 : stockage objet compatible S3 (Cloudflare R2, Scaleway, OVH, MinIO…), recommandé en production.
 */
export interface Stockage {
  deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void>;
  supprimer(cle: string): Promise<void>;
  url(cle: string): string;
}

export class StockageLocal implements Stockage {
  readonly dossier: string;

  constructor(dossier: string, private readonly urlPublique: string) {
    this.dossier = resolve(dossier);
  }

  private chemin(cle: string) {
    const chemin = resolve(join(this.dossier, cle));
    if (!chemin.startsWith(this.dossier)) throw new Error('Clé de fichier invalide');
    return chemin;
  }

  async deposer(cle: string, contenu: Buffer) {
    const chemin = this.chemin(cle);
    await mkdir(dirname(chemin), { recursive: true });
    await writeFile(chemin, contenu);
  }

  async supprimer(cle: string) {
    await unlink(this.chemin(cle)).catch(() => undefined);
  }

  url(cle: string) {
    return `${this.urlPublique.replace(/\/$/, '')}/${cle}`;
  }
}

export class StockageS3 implements Stockage {
  private readonly client: S3Client;

  constructor(
    private readonly bucket: string,
    private readonly urlPublique: string,
    options: { endpoint?: string; region: string; accessKeyId: string; secretAccessKey: string },
  ) {
    this.client = new S3Client({
      region: options.region,
      endpoint: options.endpoint || undefined,
      forcePathStyle: !!options.endpoint,
      credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
    });
  }

  async deposer(cle: string, contenu: Buffer, typeMime: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: cle, Body: contenu, ContentType: typeMime, CacheControl: 'public, max-age=31536000, immutable' }),
    );
  }

  async supprimer(cle: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: cle }));
  }

  url(cle: string) {
    return `${this.urlPublique.replace(/\/$/, '')}/${cle}`;
  }
}

export function creerStockage(): Stockage {
  const urlPublique = process.env.STORAGE_PUBLIC_URL || 'http://localhost:4100/media';
  if (process.env.STORAGE_DRIVER === 's3') {
    const requis = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'];
    const manquants = requis.filter((k) => !process.env[k]);
    if (manquants.length) throw new Error(`Stockage S3 : variables manquantes ${manquants.join(', ')}`);
    return new StockageS3(process.env.S3_BUCKET!, urlPublique, {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || 'auto',
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    });
  }
  return new StockageLocal(process.env.STORAGE_LOCAL_DIR || './uploads', urlPublique);
}
