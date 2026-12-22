import Script from 'next/script';
import {legacyMarkup} from './legacy-markup';
// Первый этап: точная структура прежнего лендинга, без CMS-подмены контента.
export default function Home(){return <><div dangerouslySetInnerHTML={{__html:legacyMarkup}}/><Script src="/legacy.js" strategy="afterInteractive"/></>}
