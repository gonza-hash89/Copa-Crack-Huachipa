import Hero from "@/components/Hero";
import Fixture from "@/components/Fixture";
import EnVivo from "@/components/torneo/EnVivo";
import Teams from "@/components/Teams";
import TablaPosiciones from "@/components/torneo/TablaPosiciones";
import PastTournaments from "@/components/PastTournaments";
import PhotoGallery from "@/components/PhotoGallery";
import Sponsors from "@/components/Sponsors";
import RegisterForm from "@/components/RegisterForm";

export default function Home() {
  return (
    <>
      <Hero />
      <Fixture />
      <EnVivo />
      <Teams />
      <TablaPosiciones />
      <PastTournaments />
      <PhotoGallery />
      <Sponsors />
      <RegisterForm />
    </>
  );
}
