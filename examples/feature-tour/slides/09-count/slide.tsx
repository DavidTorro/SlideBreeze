import { defineSlide } from "slidebreeze";
import { tourSlide } from "../../components/tour.tsx";

export default defineSlide(({ text }) => tourSlide(text));
