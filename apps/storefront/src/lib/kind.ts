/** What a shop sells decides the words, price steps and filters on the website. Chosen under "Contact and offer" in the admin. Plain data, so it is safe in the browser. */
export type KindName = "electronics" | "jewellery" | "fashion";
/** Filters made from product options, or from the details typed in the admin. */
export const FACETS = ["metal", "purity", "stone", "size", "colour", "fabric", "fit"] as const;
export type FacetKey = (typeof FACETS)[number];
export type Facet = { key: FacetKey; title: string };
type Pair = [string, string];
export type Kind = {
  /** Browser title and description of the homepage */ title: string; about: string;
  search: { hint: string; page: string; popular: string[]; popularPage: string[]; none: string; noneText: string };
  ask: { product: Pair; list: Pair; foot: Pair; photos: string }; empty: string; fresh: string;
  prices: Pair[]; /** The "small prices" section on the homepage */ small: { max: number; name: string }; /** The discount, in percent, that makes a product a deal */ deal: number; steps: string[];
  /** Rooms or occasions: product tags with their own filter */ setups: Pair[]; setupTitle: string; setupAsk: string; resolution: boolean; facets: Facet[];
  /** Product details shown first */ facts: string[]; specs: string; labels: Record<string, string>; noWarranty: string; bundle: string; box: string;
  /** Options the customer must choose, and the guide that helps */ sizes: string[]; sizeGuide: string; faq: { fit: Pair; back: Pair; warranty: Pair }; contactFaq: Pair; topic: string; returnReason: string; quoteHint: string; guides: { title: string; text: string; ask: Pair; link: string }; categoryGuide: Record<string, string>;
  /** Changes to the shared help pages */ help: Pair[];
};
export const KINDS: Record<KindName, Kind> = {
  electronics: {
    title: "HDMI, USB-C and AV accessories", about: "HDMI, USB-C, audio, KVM and storage accessories",
    search: { hint: "Search HDMI, USB-C, KVM", page: "Search by product or port", popular: ["HDMI splitter", "USB-C hub", "KVM switch", "Capture card", "Wireless HDMI", "Optical cable"], popularPage: ["HDMI switch", "USB-C hub", "HDMI to VGA", "Toslink cable", "Capture card", "KVM switch", "HDMI splitter", "Digital microscope"], none: "Try a port name such as HDMI or USB-C.", noneText: "Check the spelling, use fewer words, or search by port name such as HDMI, USB-C or VGA." },
    ask: { product: ["Will it work with your device?", "Ask us on WhatsApp before you buy"], list: ["Can’t find the right part?", "Send us a photo of your ports on WhatsApp"], foot: ["Not sure what fits?", "Send us a photo of your ports and we will suggest the right part."], photos: "Best for photos of your ports" },
    empty: "Find the right cable, adapter or hub for your setup.", fresh: "from audio cables to HDMI matrix switches",
    prices: [["Under ₹499", "0-499"], ["₹500 to ₹1,999", "500-1999"], ["₹2,000 to ₹9,999", "2000-9999"], ["₹10,000 and above", "10000-"]], small: { max: 499, name: "₹499" }, deal: 40, steps: ["40", "50", "60", "70"],
    setups: [["Home Theatre", "HDMI switches, eARC extractors and optical audio"], ["Work-From-Home Desk", "USB-C docks and dual-monitor adapters"], ["Gaming & Streaming", "Capture cards and high-speed HDMI"], ["Conference Room", "Wireless HDMI, splitters and KVM"], ["Classroom & Projector", "VGA and HDMI converters, long cables"], ["Data Backup", "SSD enclosures and drive docks"], ["Science & Hobby", "Digital microscopes and optics"], ["Mining Rig", "PCIe risers and power splitters"]],
    setupTitle: "Setup", setupAsk: "What are you setting up?", resolution: true, facets: [],
    facts: ["Resolution", "Video Capture Resolution", "Port", "Connector Type", "Data Transfer Rate", "Length", "Number of Ports", "Connectivity Technology", "Material"], specs: "Specifications", labels: { Size: "Size or model", Color: "Colour" }, noWarranty: "Ask us about warranty", bundle: "Complete your setup", box: "In the box", sizes: [], sizeGuide: "",
    faq: { fit: ["How do I know it will fit?", "Compare the port names on your devices with the specifications on this page. If you are unsure, send us a photo of your ports on WhatsApp."], back: ["Can I return it if it does not work for me?", "Yes. Contact us within 7 days of delivery. Return it in its original condition with the invoice."], warranty: ["What does the warranty cover?", "The warranty period is not listed for this product. Contact us and we will confirm it."] },
    contactFaq: ["How do I know if a product fits my device?", "Compare the port names on both devices with the product specifications, or read our buying guides. You can also send us a photo of your ports on WhatsApp."],
    topic: "Tell us which ports you have and what you want to connect.", returnReason: "Does not fit my device", quoteHint: "Cable lengths, installation date or a product we do not list",
    guides: { title: "Buying guides", text: "Answer two questions and we will show you what fits. No technical knowledge needed.", ask: ["Still not sure?", "Send us a photo of your ports on WhatsApp"], link: "Find the right cable or adapter" },
    categoryGuide: { "hdmi-display": "hdmi-versions", "usb-c-hubs-converters": "usb-c-video", "audio-home-theatre": "earc-optical", cables: "hdmi-versions", "kvm-pro-av": "hdmi-versions" }, help: [],
  },
  jewellery: {
    title: "Gold, diamond and pearl jewellery", about: "Rings, earrings, necklaces, bangles and bracelets in gold, diamond and pearl",
    search: { hint: "Search rings, earrings, pearls", page: "Search by piece, metal or stone", popular: ["Solitaire", "Gold hoops", "Pearl", "Mangalsutra", "Bangles", "Ruby"], popularPage: ["Solitaire ring", "Diamond studs", "Gold hoops", "Pearl", "Mangalsutra", "Bangles", "Ruby", "Pendant"], none: "Try a piece or a stone, such as ring or pearl.", noneText: "Check the spelling, use fewer words, or search by piece, metal or stone, such as ring, rose gold or ruby." },
    ask: { product: ["Want a closer look?", "Ask us on WhatsApp for more photos or help with the size"], list: ["Looking for something special?", "Send us a photo of a design you like on WhatsApp"], foot: ["Need help choosing?", "Tell us the occasion and your budget, and we will suggest a few pieces."], photos: "Best for photos of a design you like" },
    empty: "Find a piece for every day, or for the big day.", fresh: "from everyday rings to wedding pieces",
    prices: [["Under ₹15,000", "0-14999"], ["₹15,000 to ₹29,999", "15000-29999"], ["₹30,000 to ₹59,999", "30000-59999"], ["₹60,000 and above", "60000-"]], small: { max: 14999, name: "₹15,000" }, deal: 10, steps: ["10", "15", "20", "30"],
    setups: [["Engagement", "Solitaires, halos and three-stone rings"], ["Wedding", "Mangalsutras, bangles and matching bands"], ["Everyday", "Light pieces made to be worn often"], ["Festive", "Jhumkas, kadas and coloured stones"], ["Gifts", "Pendants and studs that need no size"], ["Office", "Small, simple and easy to pair"]],
    setupTitle: "Occasion", setupAsk: "What is the occasion?", resolution: false, facets: [{ key: "metal", title: "Metal" }, { key: "purity", title: "Purity" }, { key: "stone", title: "Stone" }],
    facts: ["Metal", "Purity", "Metal weight", "Stone"], specs: "Product details", labels: {}, noWarranty: "Ask us about certificates", bundle: "Pair it with", box: "What you receive", sizes: ["Ring size", "Bangle size"], sizeGuide: "ring-size",
    faq: { fit: ["How do I choose the right size?", "Measure a ring that already fits, or wrap a strip of paper around your finger, then use our ring size guide. If you are between two sizes, choose the larger one."], back: ["Can I return it?", "Yes. Contact us within 7 days of delivery. Return it in its original condition with the invoice."], warranty: ["Is it hallmarked or certified?", "Hallmark and certificate details are not listed for this piece. Contact us and we will confirm them before you order."] },
    contactFaq: ["How do I find my ring size?", "Measure the inside of a ring that already fits and compare it with our ring size guide. You can also ask us on WhatsApp."],
    topic: "Tell us the piece, metal and budget you have in mind.", returnReason: "Wrong size", quoteHint: "A design you have in mind, metal, sizes or the date you need it",
    guides: { title: "Jewellery guides", text: "Find your ring size, understand gold purity and keep your pieces looking new.", ask: ["Still not sure?", "Ask us on WhatsApp"], link: "Ring sizes, gold purity and care" },
    categoryGuide: { rings: "ring-size", earrings: "gold-purity", necklaces: "gold-purity", bangles: "jewellery-care", bracelets: "jewellery-care" },
    help: [["We test and pack every item in protective, anti-static packaging.", "We check every piece and pack it in a box inside a sealed parcel."], ["late delivery or incorrect installation", "late delivery"], ["Prices and specifications can change", "Prices and product details can change"]],
  },
  fashion: {
    title: "Clothes for every day and every festival", about: "Kurtas, sarees, dresses, shirts, jeans and kids' clothes",
    search: { hint: "Search kurtas, shirts, dresses", page: "Search by style, colour or fabric", popular: ["Kurta", "Saree", "Linen shirt", "Jeans", "Dress", "Hoodie"], popularPage: ["Cotton kurta", "Silk saree", "Linen shirt", "Jeans", "Floral dress", "Polo", "Hoodie", "Lehenga"], none: "Try a style or a colour, such as kurta or navy.", noneText: "Check the spelling, use fewer words, or search by style, colour or fabric, such as kurta, navy or linen." },
    ask: { product: ["Not sure about the size?", "Ask us on WhatsApp for measurements or more photos"], list: ["Looking for something else?", "Send us a photo of a style you like on WhatsApp"], foot: ["Need help choosing?", "Tell us the occasion and your usual size, and we will suggest a few outfits."], photos: "Best for photos of a style you like" },
    empty: "Find something for today, or for the next festival.", fresh: "from everyday tees to festive wear",
    prices: [["Under ₹1,000", "0-999"], ["₹1,000 to ₹1,999", "1000-1999"], ["₹2,000 to ₹4,999", "2000-4999"], ["₹5,000 and above", "5000-"]], small: { max: 999, name: "₹1,000" }, deal: 20, steps: ["20", "30", "40", "50"],
    setups: [["Everyday", "Easy tees, tops and denim"], ["Office", "Shirts, chinos and simple kurtas"], ["Festive", "Anarkalis, silk and men's kurtas"], ["Wedding", "Lehengas, sarees and Nehru jackets"], ["Weekend", "Dresses, checks and hoodies"], ["Gifts", "Dupattas, totes and kids' clothes"]],
    setupTitle: "Occasion", setupAsk: "What is the occasion?", resolution: false, facets: [{ key: "size", title: "Size" }, { key: "colour", title: "Colour" }, { key: "fabric", title: "Fabric" }, { key: "fit", title: "Fit" }],
    facts: ["Fabric", "Fit", "Pattern", "Sleeves", "Length"], specs: "Product details", labels: {}, noWarranty: "Ask us about fabric and care", bundle: "Wear it with", box: "What you receive", sizes: ["Size"], sizeGuide: "size-chart",
    faq: { fit: ["How do I choose the right size?", "Measure a garment that fits you well and compare it with the size chart. If you are between two sizes, choose the larger one."], back: ["Can I return it if it does not fit?", "Yes. Contact us within 7 days of delivery. Return it unworn and unwashed, with its tags and the invoice."], warranty: ["How do I wash it?", "Follow the care label inside the garment. If you are unsure, message us and we will help."] },
    contactFaq: ["How do I find my size?", "Measure your chest, waist and hips and compare them with our size chart. You can also ask us on WhatsApp."],
    topic: "Tell us the style, size and occasion you have in mind.", returnReason: "Wrong size", quoteHint: "Styles, sizes, a logo or print, and the date you need them",
    guides: { title: "Style and size guides", text: "Find your size, choose a fabric and keep your clothes looking new.", ask: ["Still not sure?", "Ask us on WhatsApp"], link: "Sizes, fabrics and care" },
    categoryGuide: { women: "size-chart", men: "size-chart", kids: "size-chart", accessories: "fabrics" },
    help: [["We test and pack every item in protective, anti-static packaging.", "We check every item, fold it and pack it in a sealed parcel."], ["late delivery or incorrect installation", "late delivery"], ["Prices and specifications can change", "Prices and product details can change"]],
  },
};
