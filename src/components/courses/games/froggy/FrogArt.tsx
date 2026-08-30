import frogAsset from "@/assets/games/frog.png.asset.json";

/** Illustrated frog used across the Froggy game (menu, scene, cards). */
export function FrogArt() {
  return (
    <img
      src={frogAsset.url}
      alt="Лягушка"
      className="w-full h-full object-contain drop-shadow-xl select-none pointer-events-none"
      draggable={false}
    />
  );
}
