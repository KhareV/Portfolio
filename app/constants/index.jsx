export const navLinks = [
  {
    id: 1,
    name: "Home",
    href: "",
    icon: "Home",
  },
  {
    id: 2,
    name: "About",
    href: "#about",
    icon: "About",
  },
  {
    id: 3,
    name: "Work",
    href: "#work",
    icon: "Work",
  },
  {
    id: 4,
    name: "Contact",
    href: "#contact",
    icon: "Contact",
  },
];

export const selectedProjects = [
  {
    name: "OushadhiChain",
    diskLabel: "SIH",
    subtitle: "Tracing an Ayurvedic herb",
    desc: "A grower records an herb batch, its origin and supporting evidence. A QR-code demo lets a buyer follow a sample batch through the supply chain and inspect its quality checks.",
    note: "The SIH prototype pairs harvest records in MongoDB with verification proofs uploaded to IPFS.",
    stack: ["Next.js", "TypeScript", "MongoDB", "IPFS"],
    href: "https://github.com/KhareV/SIH-Public",
    preview: "/archive/selected-work/sih-landing.webp",
    previewDescription: "A tulsi batch record beside a tracking button and harvest-to-processing timeline.",
    color: "#617153",
  },
  {
    name: "MedWE",
    subtitle: "Finding a pharmacy nearby",
    desc: "A pharmacy portal for browsing health products, reading about conditions and finding care nearby. The store finder uses the visitor’s location to look up pharmacies and hospitals and open directions.",
    note: "I led the team to the Smart India Hackathon finals. Our locator queries OpenStreetMap through the Overpass API.",
    stack: ["Next.js", "React", "Tailwind CSS", "Overpass API"],
    href: "https://github.com/KhareV/SIH-MedWE-Pharmacy-Website",
    preview: "/archive/selected-work/medwe-landing.webp",
    previewDescription: "A location search beside a street map of nearby pharmacies.",
    color: "#4d7781",
  },
  {
    name: "ChatFlow",
    subtitle: "A conversation for two",
    desc: "A messaging app for encrypted direct messages and peer-to-peer audio calls. The browser encrypts each message before the server relays it and stores the ciphertext.",
    note: "Each message gets a fresh AES key, wrapped separately for the sender and recipient so both can reopen the conversation.",
    stack: ["Web Crypto", "Socket.IO", "WebRTC", "MongoDB"],
    href: "https://github.com/KhareV/Cryptography-Project",
    preview: "/archive/selected-work/chatflow-landing.webp",
    previewDescription: "A dark private messaging page with a two-message conversation and an Open ChatFlow button.",
    color: "#84535c",
  },
  {
    name: "ContentChain",
    subtitle: "Licensing a digital original",
    desc: "Creators upload a work to IPFS, mint it as an NFT and set its licensing terms. Buyers can explore the marketplace, purchase a license and check how long their rights last.",
    note: "A dedicated Solidity contract tracks license expiry and renewal separately from ownership of the original token.",
    stack: ["React", "Solidity", "Hardhat", "IPFS"],
    href: "https://github.com/KhareV/ContentChain-Public",
    preview: "/archive/selected-work/contentchain-landing.webp",
    previewDescription: "A digital licensing marketplace featuring two art prints, Arc Study and Tidal Form.",
    color: "#b6674c",
  },
  {
    name: "Voyageur",
    subtitle: "From itinerary to travel journal",
    desc: "Travellers turn their preferences into a day-by-day itinerary, explore cities on a map and keep a journal for each trip. A shared journal view brings entries from past trips together.",
    note: "The itinerary planner takes trip length and travel style into account. The interactive city map is built with Leaflet.",
    stack: ["React", "Leaflet", "Gemini", "Express"],
    href: "https://github.com/KhareV/Voyageur-Your-One-Stop-Travel-Planner",
    preview: "/archive/selected-work/voyageur-landing.webp",
    previewDescription: "A trip planner set to five days in the Western Ghats, over a mountain railway vista.",
    color: "#a68b53",
  },
];

export const calculateSizes = (isSmall, isMobile, isTablet) => {
  return {
    deskScale: isSmall ? 0.04 : isMobile ? 0.05 : isTablet ? 0.06 : 0.065,
    deskPosition: isSmall
      ? [0.5, -4, 0]
      : isMobile
        ? [0.5, -4.5, 0]
        : isTablet
          ? [0.3, -5, 0]
          : [0.25, -5.5, 0],
    cubePosition: isSmall
      ? [3, -4.5, 0]
      : isMobile
        ? [4, -5, 0]
        : isTablet
          ? [5, -5, 0]
          : [9, -5.5, 0],
    reactLogoPosition: isSmall
      ? [2.5, 3.5, 0]
      : isMobile
        ? [3, 4, 0]
        : isTablet
          ? [5, 4, 0]
          : [12, 3, 0],
    ringPosition: isSmall
      ? [-4, 6, 0]
      : isMobile
        ? [-5, 7, 0]
        : isTablet
          ? [-10, 10, 0]
          : [-24, 10, 0],
    targetPosition: isSmall
      ? [-4, -8, -8]
      : isMobile
        ? [-5, -10, -10]
        : isTablet
          ? [-9, -7, -10]
          : [-13, -13, -10],
  };
};

export const workExperiences = [
  {
    id: 6,
    name: "Walmart Global Tech",
    pos: "Software Development Engineer",
    duration: "Starting Jan 2027",
    title:
      "Joining Walmart Global Tech full-time as a Software Development Engineer after my summer internship.",
    icon: "/assets/walmart.png",
    animation: "kick",
  },
  {
    id: 5,
    name: "Walmart Global Tech",
    pos: "Software Engineer Intern",
    duration: "May 2026 - Jul 2026",
    title:
      "Summer internship at Walmart Global Tech, building software for one of the world's largest retail platforms.",
    icon: "/assets/walmart.png",
    animation: "dance",
  },
  {
    id: 1,
    name: "CodeChef College Chapter, VIT Chennai",
    pos: "Full-Stack Web Engineer",
    duration: "Aug 2024 - Present",
    title:
      "Engineered MailChef and CIMP platforms, optimizing algorithms and automating club management workflows.",
    icon: "/assets/codechef.png",
    animation: "victory",
  },
  {
    id: 2,
    name: "iSpace College Club, VIT Chennai",
    pos: "Full-Stack Web Engineer",
    duration: "Nov 2024 - Present",
    title:
      "Built flagship 'CSS Battles' website using React, Node.js, MongoDB, handling 500+ registrations efficiently.",
    icon: "/assets/ispace.png",
    animation: "swing",
  },
  {
    id: 3,
    name: "Hackathon Leadership – Spectrum, Devshouse & SIH",
    pos: "Team Lead",
    duration: "Apr 2024 - Apr 2025",
    title:
      "Led teams to build SkillBridge and MedWE, ranking top 3 nationally in Spectrum and achieving SIH Hackathon finalist status.",
    icon: "/assets/hackathons.png",
    animation: "salute",
  },
  {
    id: 4,
    name: "Dandiya Night Organizer",
    pos: "Event Organizer",
    duration: "Nov 2022",
    title:
      "Organized a legendary dandiya night, bringing sticks and spins to 500+ attendees with more energy than my coding marathons!",
    icon: "/assets/dandiya.png",
    animation: "clapping",
  },
];
