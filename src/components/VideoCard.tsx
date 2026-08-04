import React, { useState, useEffect } from "react";
import styled from "styled-components";
import { getThumbnail } from "../utils/getThumbnail";
import {
  saveFavorite,
  removeFavorite,
  isFavorite,
} from "../services/favorites";
import { auth } from "../firebase";
import { FaRegStar, FaStar, FaPlay } from "react-icons/fa";

type VideoCardProps = {
  title: string;
  videoId: string;
  videoUrl: string;
  onClick: () => void;
  canFavorite: boolean;
};

/* A card in the lobby: a poster you can walk up to. */
const Card = styled.article`
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  background: ${({ theme }) => theme.cardBg};
  border: 1px solid ${({ theme }) => theme.border};
  box-shadow: 0 10px 24px -14px rgba(0, 0, 0, 0.7);
  transition:
    transform 0.25s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.25s ease,
    border-color 0.25s ease;

  &:hover {
    transform: translateY(-6px);
    border-color: ${({ theme }) => theme.accent};
    box-shadow: 0 22px 44px -18px rgba(0, 0, 0, 0.8);
  }
`;

const Poster = styled.button`
  display: block;
  position: relative;
  width: 100%;
  padding: 0;
  border: 0;
  background: #000;
  aspect-ratio: 16 / 9;
  cursor: pointer;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transition: transform 0.4s ease, filter 0.3s ease;
  }

  &:hover img {
    transform: scale(1.06);
    filter: brightness(0.72);
  }

  &:hover > span {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
`;

/* Play badge that surfaces on hover. */
const PlayBadge = styled.span`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 0.9rem;
  background: rgba(20, 20, 24, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(4px);
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.85);
  transition: opacity 0.22s ease, transform 0.22s ease;
  pointer-events: none;
`;

const Body = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 0.85rem 0.85rem;
`;

const Title = styled.h3`
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.35;
  color: ${({ theme }) => theme.text};
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const IconButton = styled.button`
  flex-shrink: 0;
  background: none;
  border: none;
  cursor: pointer;
  color: ${({ theme }) => theme.muted};
  font-size: 1.1rem;
  line-height: 1;
  padding: 2px;
  transition: color 0.2s ease, transform 0.15s ease;

  &:hover {
    color: ${({ theme }) => theme.accent};
    transform: scale(1.15);
  }
`;

const VideoCard: React.FC<VideoCardProps> = ({
  title,
  videoId,
  videoUrl,
  onClick,
}) => {
  const user = auth.currentUser;
  const [favorite, setFavorite] = useState(false);

  useEffect(() => {
    if (user) {
      isFavorite(videoId).then((exists: boolean) => setFavorite(exists));
    }
  }, [user, videoId]);

  const toggleFavorite = async () => {
    if (!user) {
      alert("Please sign in to save favorites.");
      return;
    }

    if (favorite) {
      await removeFavorite(videoId);
      setFavorite(false);
    } else {
      await saveFavorite(videoId, videoUrl);
      setFavorite(true);
    }
  };

  return (
    <Card>
      <Poster onClick={onClick} aria-label={`Play ${title}`}>
        <img src={getThumbnail(videoUrl)} alt="" loading="lazy" />
        <PlayBadge>
          <FaPlay />
        </PlayBadge>
      </Poster>
      <Body>
        <Title>{title}</Title>
        <IconButton
          onClick={toggleFavorite}
          aria-label={favorite ? "Remove favorite" : "Add favorite"}
        >
          {favorite ? <FaStar color="gold" /> : <FaRegStar />}
        </IconButton>
      </Body>
    </Card>
  );
};

export default VideoCard;
