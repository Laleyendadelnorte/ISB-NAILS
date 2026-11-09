import type { Metadata } from 'next';
import './globals.css';
import './fonts.css';
export const metadata: Metadata = { title: {default:'ISB Nails Global',template:'%s | ISB Nails'}, description:'Cosmética profesional, formación ESPROU y comunidad de distribuidores.',metadataBase:new URL(process.env.APP_URL || 'http://localhost:3000'), robots:process.env.INDEXABLE==='true'?{index:true,follow:true}:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>}
