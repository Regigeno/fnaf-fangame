export const ASSET_PATHS = {
  title: "./assets/title-bg.jpg",
  officeCenter: "./assets/office-center.jpg",
  officeLeftOpen: "./assets/office-left-open.jpg",
  officeLeftClosed: "./assets/office-left-closed.jpg",
  officeLeftVela: "./assets/office-left-vela.jpg",
  officeRightOpen: "./assets/office-right-open.jpg",
  officeRightClosed: "./assets/office-right-closed.jpg",
  officeRightBram: "./assets/office-right-bram.jpg",
  officeCurator: "./assets/office-curator.jpg",
  officeBlackout: "./assets/office-blackout.jpg",
  camStage: "./assets/cam-stage.jpg",
  camWestGallery: "./assets/cam-west-gallery.jpg",
  camDining: "./assets/cam-dining.jpg",
  camCollection: "./assets/cam-collection.jpg",
  camWestHall: "./assets/cam-west-hall.jpg",
  camEastHall: "./assets/cam-east-hall.jpg",
  camAtelier: "./assets/cam-atelier.jpg",
  camVent: "./assets/cam-vent.jpg",
  camBoiler: "./assets/cam-boiler.jpg",
  camEntrance: "./assets/cam-entrance.jpg",
  vela: "./assets/vela-portrait.jpg",
  bram: "./assets/bram-portrait.jpg",
  pip: "./assets/pip-portrait.jpg",
  curator: "./assets/curator-portrait.jpg",
  scareVela: "./assets/jumpscare-vela.jpg",
  scareBram: "./assets/jumpscare-bram.jpg",
  scarePip: "./assets/jumpscare-pip.jpg",
  scareCurator: "./assets/jumpscare-curator.jpg",
} as const;

export type AssetKey = keyof typeof ASSET_PATHS;

export type AssetMap = Record<AssetKey, HTMLImageElement>;

export async function loadAssets(
  onProgress?: (loaded: number, total: number) => void,
): Promise<AssetMap> {
  const entries = Object.entries(ASSET_PATHS) as [AssetKey, string][];
  const images = {} as AssetMap;
  let loaded = 0;
  await Promise.all(
    entries.map(
      ([key, src]) =>
        new Promise<void>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            images[key] = img;
            loaded += 1;
            onProgress?.(loaded, entries.length);
            resolve();
          };
          img.onerror = () => reject(new Error(`Failed to load ${src}`));
          img.src = src;
        }),
    ),
  );
  return images;
}

export const CAM_ASSET: Record<string, AssetKey> = {
  stage: "camStage",
  westGallery: "camWestGallery",
  dining: "camDining",
  collection: "camCollection",
  westHall: "camWestHall",
  eastHall: "camEastHall",
  atelier: "camAtelier",
  vent: "camVent",
  boiler: "camBoiler",
  entrance: "camEntrance",
};
