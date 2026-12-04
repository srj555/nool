import type { Catalogue, Product } from "../contracts";

const boutiques: Catalogue["boutiques"] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    slug: "maya-studio",
    name: "Maya Studio",
    town: "Kochi",
    description:
      "An illustrative boutique profile for the NOOL design preview.",
    image: "/img/fbe92a12653d59fe4a5a5894c0ff09cf.jpg",
    isExample: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    slug: "ila-collective",
    name: "Ila Collective",
    town: "Thrissur",
    description:
      "An illustrative boutique profile. No seller partnership is claimed.",
    image: "/img/74c6a7b2dba8599c21ad86981f31c407.jpg",
    isExample: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    slug: "oru-design",
    name: "Oru Design",
    town: "Kozhikode",
    description:
      "An illustrative boutique profile. The live collection is being prepared.",
    image: "/img/d267647e14766b5e3d0a9b2672871a20.jpg",
    isExample: true,
  },
];
const examples = [
  [
    "Everyday Edit",
    "everyday-edit",
    0,
    "Co-ords",
    15900,
    "81e93ea2cba798e010a959bd1379e135",
    "A relaxed linen shirt and wide trousers, imagined for everyday dressing.",
  ],
  [
    "Sunday in Linen",
    "sunday-in-linen",
    1,
    "Dresses",
    18900,
    "7bb601c9c66122d29b476457d18f58e9",
    "A softly gathered midi with a square neckline and room to move.",
  ],
  [
    "Soft Layers",
    "soft-layers",
    1,
    "Co-ords",
    14900,
    "4661252f02500ab2c96d0b4479970bb3",
    "Easy, layered separates in a quiet olive shade.",
  ],
  [
    "A Little Less",
    "a-little-less",
    2,
    "Tops",
    11900,
    "d267647e14766b5e3d0a9b2672871a20",
    "A simple cotton-linen silhouette with an easy neckline.",
  ],
  [
    "Quiet Form",
    "quiet-form",
    0,
    "Tops",
    12900,
    "a2b90019e611469b277cb595415d15d8",
    "An oversized linen shirt with a softly curved hem.",
  ],
  [
    "Earth & Ease",
    "earth-and-ease",
    2,
    "Dresses",
    21900,
    "af955b0fec8be81b510829c4ecbe58b8",
    "A warm-toned midi with a relaxed fit and gentle movement.",
  ],
] as const;
export const sampleCatalogue: Catalogue = {
  source: "sample",
  boutiques,
  products: examples.map((row, index): Product => {
    const boutique = boutiques[row[2]];
    return {
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      slug: row[1],
      name: row[0],
      boutiqueId: boutique.id,
      boutiqueName: boutique.name,
      category: row[3],
      priceMinor: row[4],
      description: `${row[6]} Example product only; price and availability are illustrative.`,
      material: "Illustrative linen blend",
      care: "Final care instructions will be supplied with the real collection.",
      images: [
        { url: `/img/${row[5]}.jpg`, alt: `${row[0]} — example garment` },
      ],
      isExample: true,
      status: "published",
      variants: ["XS", "S", "M", "L", "XL"].map((size, variantIndex) => ({
        id: `00000000-0000-4000-8000-${String(1000 + index * 10 + variantIndex).padStart(12, "0")}`,
        sku: `EXAMPLE-${index + 1}-${size}`,
        size,
        color: "As pictured",
        priceMinor: row[4],
        availableQuantity: 5,
        fulfilmentMode: "dubai_stock",
        leadTimeMinDays: null,
        leadTimeMaxDays: null,
      })),
    };
  }),
};
