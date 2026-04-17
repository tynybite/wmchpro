type ResponsiveImage = {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
};

type InitiativeImageSet = {
  card: ResponsiveImage;
  logo: ResponsiveImage;
};

export const brandLogo: ResponsiveImage = {
  src: "/optimized/foundation-logo-96.webp",
  srcSet:
    "/optimized/foundation-logo-96.webp 96w, /optimized/foundation-logo-192.webp 192w",
  sizes: "48px",
  width: 96,
  height: 96,
};

export const heroImage: ResponsiveImage = {
  src: "/optimized/hero-campus-640.webp",
  srcSet:
    "/optimized/hero-campus-480.webp 480w, /optimized/hero-campus-640.webp 640w",
  sizes: "(min-width: 1024px) 44vw, 100vw",
  width: 640,
  height: 640,
};

export const studentsLabImage: ResponsiveImage = {
  src: "/optimized/students-lab-640.webp",
  srcSet:
    "/optimized/students-lab-480.webp 480w, /optimized/students-lab-640.webp 640w",
  sizes: "(min-width: 1024px) 45vw, 100vw",
  width: 640,
  height: 640,
};

const initiativeImages: Record<string, InitiativeImageSet> = {
  "/college.jpeg": createInitiativeImageSet("college"),
  "/career.jpeg": createInitiativeImageSet("career"),
  "/hospital.jpeg": createInitiativeImageSet("hospital"),
  "/medicine.jpeg": createInitiativeImageSet("medicine"),
};

export function getCardImage(src: string): ResponsiveImage {
  return initiativeImages[src]?.card ?? fallbackImage(src);
}

export function getLogoImage(src: string): ResponsiveImage {
  return initiativeImages[src]?.logo ?? fallbackImage(src);
}

function createInitiativeImageSet(name: string): InitiativeImageSet {
  return {
    card: {
      src: `/optimized/${name}-card-720.webp`,
      srcSet: [
        `/optimized/${name}-card-480.webp 480w`,
        `/optimized/${name}-card-720.webp 720w`,
        `/optimized/${name}-card-1080.webp 1080w`,
      ].join(", "),
      sizes:
        "(min-width: 1024px) 31vw, (min-width: 640px) 46vw, calc(100vw - 3rem)",
      width: 720,
      height: 720,
    },
    logo: {
      src: `/optimized/${name}-logo-96.webp`,
      srcSet: [
        `/optimized/${name}-logo-96.webp 96w`,
        `/optimized/${name}-logo-192.webp 192w`,
      ].join(", "),
      sizes: "56px",
      width: 96,
      height: 96,
    },
  };
}

function fallbackImage(src: string): ResponsiveImage {
  return {
    src,
    srcSet: src,
    sizes: "100vw",
    width: 640,
    height: 640,
  };
}
