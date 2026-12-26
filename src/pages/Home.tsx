import Icon from "../components/Icon";
import SocialLinks from "../components/SocialLinks";

const LINE = "flex items-center justify-center gap-2.5 opacity-80 md:text-lg";

function Home() {
  return (
    // Centred because the koi circle around the middle (src/components/Pond.tsx)
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight md:text-5xl">
          Zaid Alsaheb
        </h1>
        <p className={LINE}>
          <Icon name="alien" className="size-5" />
          Software Engineer and GTM Nerd
        </p>
        <p className={LINE}>
          <Icon name="pin" className="size-5" />
          Madrid, Spain
        </p>
      </div>
      <SocialLinks />
    </div>
  );
}

export default Home;
