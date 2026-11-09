import type {MetadataRoute} from 'next';
export default function sitemap():MetadataRoute.Sitemap{const base=process.env.APP_URL||'http://localhost:3000';return ['us','do','ve'].flatMap(m=>['','/shop','/academy','/distributors','/about','/contact'].map(p=>({url:`${base}/${m}${p}`,alternates:{languages:{'en-US':`${base}/us${p}`,'es-DO':`${base}/do${p}`,'es-VE':`${base}/ve${p}`}}})));}
