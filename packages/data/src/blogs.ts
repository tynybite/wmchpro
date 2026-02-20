export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  author: string;
  date: string;
  tags: string[];
  imageUrl: string;
  featured: boolean;
}

export const blogPosts: BlogPost[] = [
  {
    id: "1",
    title: "Understanding Electro-Homeopathy: A Modern Approach to Ancient Healing",
    slug: "understanding-electro-homeopathy",
    excerpt: "Discover how Electro-Homeopathy combines traditional herbal wisdom with modern medical principles to create a holistic healing system.",
    content: "Electro-Homeopathy, developed by Count Cesare Mattei in the 19th century, represents a unique synthesis of botanical medicine and electromagnetic principles...",
    author: "Dr. WMCH Faculty",
    date: "2025-01-15",
    tags: ["Electro-Homeopathy", "Alternative Medicine", "Healthcare"],
    imageUrl: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=800",
    featured: true
  },
  {
    id: "2",
    title: "Career Opportunities After B.E.M.S.: Your Path to Healthcare Success",
    slug: "career-after-bems",
    excerpt: "Explore the diverse career paths available to B.E.M.S. graduates in India and abroad.",
    content: "Completing a B.E.M.S. degree opens doors to numerous rewarding career opportunities in the healthcare sector...",
    author: "Placement Cell, WMCH",
    date: "2025-02-01",
    tags: ["Career", "BEMS", "Placements"],
    imageUrl: "https://images.unsplash.com/photo-1559757175-5700dde675bc?q=80&w=800",
    featured: true
  },
  {
    id: "3",
    title: "The Stipend Program: Earn While You Learn at WMCH",
    slug: "stipend-program-wmch",
    excerpt: "Learn how WMCH's unique stipend program helps graduates earn up to ₹20,000/month while gaining clinical experience.",
    content: "One of the most distinctive features of studying at WMCH is our comprehensive stipend program...",
    author: "WMCH Administration",
    date: "2025-02-10",
    tags: ["Stipend", "Financial Aid", "Career"],
    imageUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=800",
    featured: true
  }
];
