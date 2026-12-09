import { defineSlide } from "slidebreeze";
import { chapterSlide } from "../../components/chapter.tsx";
export default defineSlide(({ text }) => chapterSlide(text));
