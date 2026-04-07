export interface GalleryVideo {
  url: string;
  title: string;
}

export interface VideoGalleryConfig {
  heading: string;
  videos: GalleryVideo[];
  columns: 2 | 3 | 4;
}
