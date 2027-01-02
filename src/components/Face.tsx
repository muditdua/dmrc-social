// Avatar photo, or an initial when none is set.
export default function Face({ url, name, color }: { color?: string | null; url?: string | null; name: string }) {
  return url
    ? <img src={url} alt="" className="mr-1 inline-block size-5 rounded-full object-cover align-middle" />
    : <b className="mr-1 inline-block size-5 rounded-full border border-current/30 text-center align-middle" style={{ background: color ?? undefined }}>{name.slice(0, 1).toUpperCase()}</b>;
}
