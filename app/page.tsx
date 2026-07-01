import Preloader from "@/components/Preloader";
import Cursor from "@/components/Cursor";
import Grain from "@/components/Grain";
import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Works from "@/components/Works";
import About from "@/components/About";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Preloader />
      <Cursor />
      <Grain />
      <Nav />
      <main id="main">
        <Hero />
        <Works />
        <About />
        <Footer />
      </main>
    </>
  );
}
