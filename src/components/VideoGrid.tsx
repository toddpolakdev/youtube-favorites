import React from "react";
import styled from "styled-components";
import VideoCard from "./VideoCard";

type Video = {
  id: string;
  title: string;
  url: string;
};

type VideoGridProps = {
  videos: Video[];
  /** Receives the index so the theater can page through the whole list. */
  onSelect: (index: number) => void;
  canFavorite?: boolean;
};

const Grid = styled.div`
  display: grid;
  gap: 1.5rem;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
`;

const VideoGrid: React.FC<VideoGridProps> = ({
  videos,
  onSelect,
  canFavorite = false,
}) => {
  return (
    <Grid>
      {videos.map((video, index) => (
        <VideoCard
          key={video.id}
          videoId={video.id}
          title={video.title}
          videoUrl={video.url}
          onClick={() => onSelect(index)}
          canFavorite={canFavorite}
        />
      ))}
    </Grid>
  );
};

export default VideoGrid;
