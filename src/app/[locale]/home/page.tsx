import { Home } from "@/components/home/Home";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { CategoryBar } from "@/components/home/CategoryBar";
import { HERO_MOCK } from "@/components/home/heroMock";

export default function HomePage() {
  return (
    <Home
      pick={
        <>
          <HeroCarousel cards={HERO_MOCK} />
          <CategoryBar />
        </>
      }
    />
  );
}
