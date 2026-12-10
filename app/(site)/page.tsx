import { AtelierSection } from "@/components/atelier/AtelierSection";
import { SilkCurtain } from "@/components/intro/SilkCurtain";
import { Collections } from "@/components/sections/Collections";
import { Colourways } from "@/components/sections/Colourways";
import { Footer } from "@/components/sections/Footer";
import { Join } from "@/components/sections/Join";
import { Lookbook } from "@/components/sections/Lookbook";
import { Manifesto } from "@/components/sections/Manifesto";
import { Marquee } from "@/components/sections/Marquee";
import { Nav } from "@/components/sections/Nav";
import { Shop } from "@/components/sections/Shop";
import { SmoothScroll } from "@/components/sections/SmoothScroll";

const HomePage = () => (
  <>
    <SmoothScroll />
    <a href="#main" className="sr-only z-[70] bg-paper px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
      Skip to content
    </a>
    <Nav />
    <SilkCurtain />
    <main id="main">
      <span id="top" />
      <h1 className="sr-only">AG Couture — African print couture made in Ghana. Esteem personified.</h1>
      <AtelierSection />
      <Colourways />
      <Marquee />
      <Manifesto />
      <Collections />
      <Shop />
      <Lookbook />
      <Join />
    </main>
    <Footer />
  </>
);

export default HomePage;
