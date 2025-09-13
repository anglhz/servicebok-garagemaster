import { Helmet } from 'react-helmet-async'

interface SEOProps {
  title: string
  description?: string
  canonical?: string
  noIndex?: boolean
  structuredData?: Record<string, any>
}

export default function SEO({ title, description, canonical, noIndex, structuredData }: SEOProps) {
  const url = canonical || (typeof window !== 'undefined' ? window.location.href : undefined)
  const desc = description ? description.slice(0, 160) : undefined

  return (
    <Helmet>
      <title>{title}</title>
      {desc && <meta name="description" content={desc} />}
      {url && <link rel="canonical" href={url} />}
      {noIndex && <meta name="robots" content="noindex,nofollow" />}

      {/* Open Graph */}
      <meta property="og:title" content={title} />
      {desc && <meta property="og:description" content={desc} />}
      {url && <meta property="og:url" content={url} />}

      {/* Twitter */}
      <meta name="twitter:card" content="summary" />
      <meta name="twitter:title" content={title} />
      {desc && <meta name="twitter:description" content={desc} />}

      {/* Structured data */}
      {structuredData && (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      )}
    </Helmet>
  )
}
