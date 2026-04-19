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
  src: "/foundation.webp",
  srcSet: "/foundation.webp",
  sizes: "48px",
  width: 800,
  height: 800,
};

export const heroImage: ResponsiveImage = {
  src: "/foundation.webp",
  srcSet: "/foundation.webp",
  sizes: "(min-width: 1024px) 44vw, 100vw",
  width: 800,
  height: 800,
};

export const studentsLabImage: ResponsiveImage = {
  src: "/college.webp",
  srcSet: "/college.webp",
  sizes: "(min-width: 1024px) 45vw, 100vw",
  width: 800,
  height: 800,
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
      src: `/${name}.webp`,
      srcSet: `/${name}.webp`,
      sizes:
        "(min-width: 1024px) 31vw, (min-width: 640px) 46vw, calc(100vw - 3rem)",
      width: 800,
      height: 800,
    },
    logo: {
      src: `/${name}.webp`,
      srcSet: `/${name}.webp`,
      sizes: "56px",
      width: 800,
      height: 800,
    },
  };
}

function fallbackImage(src: string): ResponsiveImage {
  return {
    src,
    srcSet: src,
    sizes: "100vw",
    width: 800,
    height: 800,
  };
}
