// Short looping console clip with an instant still image.
// Usage in a page:
//   import { ConsoleClip } from "/snippets/console-clip.jsx";
//   <ConsoleClip flow="buy-number" caption="Search the inventory and pick a number." />
// The poster (a small WebP) shows at once; the video only downloads when it scrolls into view.
export const ConsoleClip = ({ flow, caption, alt }) => {
  const base = `/images/console/${flow}`;
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        video.preload = "auto";
        video.play().catch(() => {});
        io.disconnect();
      }
    }, { rootMargin: "200px" });
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <figure style={{ margin: "1.5rem 0" }}>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        poster={`${base}/poster.webp`}
        width="1280"
        height="800"
        aria-label={alt || caption}
        style={{ width: "100%", height: "auto", borderRadius: "12px", border: "1px solid rgba(128,128,128,.25)" }}
      >
        <source src={`${base}/clip.webm`} type="video/webm" />
        <source src={`${base}/clip.mp4`} type="video/mp4" />
      </video>
      {caption && (
        <figcaption style={{ fontSize: "0.875rem", opacity: 0.75, marginTop: "0.5rem" }}>{caption}</figcaption>
      )}
    </figure>
  );
};
