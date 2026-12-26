import CopyEmailText from "../components/CopyEmailText";
import Reveal from "../components/Reveal";
import SocialLinks from "../components/SocialLinks";
import { SECTION_TITLE } from "../surface";

function Contact() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-8">
      <Reveal>
        <h2 className={SECTION_TITLE}>Contact</h2>
      </Reveal>

      <div className="flex flex-col gap-5">
        {/* The copy button stays outside the reveal: it renders a fixed toast, which a transformed ancestor would trap */}
        <Reveal className="flex flex-col gap-5">
          <p className="text-2xl font-bold tracking-tight md:text-3xl">
            Want to work together?
          </p>
          <p className="leading-relaxed opacity-80">
            If you need someone who can make things happen at any given moment,
            <br />
            send me an email at my business address.
          </p>
        </Reveal>
        <CopyEmailText className="self-start text-lg md:text-xl" />
        <Reveal className="flex items-center gap-5">
          <span className="opacity-80">or stalk me on</span>
          <SocialLinks email={false} className="gap-5" />
        </Reveal>
      </div>
    </div>
  );
}

export default Contact;
