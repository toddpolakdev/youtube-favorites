/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from "react";
import styled from "styled-components";
import favorites from "../data/favorites.json";
import VideoGrid from "../components/VideoGrid";
import Theater from "../theater/Theater";
import LoginButton from "../components/LoginButton";
import LogoutButton from "../components/LogoutButton";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "../firebase";
import { getFavorites, saveFavorite } from "../services/favorites";
import { getYouTubeId } from "../utils/getThumbnail";

/* The lobby: house lights up, velvet and brass, before you walk into the
   auditorium (Theater). */

const Wrapper = styled.div`
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: clamp(1.5rem, 5vw, 3.5rem) 1.25rem 4rem;
  isolation: isolate;

  /* Pool of house light overhead. */
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background: radial-gradient(
      90% 60% at 50% -10%,
      ${({ theme }) => theme.glow} 0%,
      transparent 62%
    );
  }
`;

const Container = styled.div`
  width: 100%;
  max-width: 1000px;
  padding: clamp(1.25rem, 4vw, 2.5rem);
  background: ${({ theme }) => theme.cardBg};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 16px;
  box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.55);
`;

const Header = styled.header`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.75rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid ${({ theme }) => theme.border};
`;

/* Marquee sign: brass lettering under a run of bulbs. */
const Marquee = styled.div`
  position: relative;
  padding-top: 0.85rem;

  /* the bulb strip */
  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 2px;
    right: 2px;
    height: 6px;
    border-radius: 3px;
    background-image: radial-gradient(
      circle at 3px 3px,
      ${({ theme }) => theme.accent} 0 2px,
      transparent 2.5px
    );
    background-size: 14px 6px;
    filter: drop-shadow(0 0 5px ${({ theme }) => theme.glow});
    opacity: 0.85;
  }
`;

const Title = styled.h1`
  font-size: clamp(1.4rem, 3.4vw, 2.1rem);
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
  background: linear-gradient(
    100deg,
    ${({ theme }) => theme.accent} 0%,
    #f3e2b4 38%,
    ${({ theme }) => theme.accent} 62%,
    #8a5f14 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
`;

const Tagline = styled.p`
  margin: 0.3rem 0 0;
  font-size: 0.68rem;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.muted};
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
`;

const ToggleButton = styled.button`
  padding: 0.55rem 0.95rem;
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 999px;
  background: ${({ theme }) => theme.accentSoft};
  color: ${({ theme }) => theme.text};
  font-size: 0.85rem;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.15s ease;

  &:hover {
    background: ${({ theme }) => theme.buttonBg};
    color: #fff;
    transform: translateY(-1px);
  }
`;

const Form = styled.form`
  display: flex;
  gap: 0.75rem;
  margin-bottom: 2rem;

  input {
    flex: 1;
    min-width: 0;
    padding: 0.8rem 1rem;
    border-radius: 10px;
    border: 1px solid ${({ theme }) => theme.border};
    background: ${({ theme }) => theme.background};
    color: ${({ theme }) => theme.text};
    font-size: 0.95rem;

    &::placeholder {
      color: ${({ theme }) => theme.muted};
    }
  }

  button {
    padding: 0.8rem 1.6rem;
    border: none;
    border-radius: 10px;
    background: ${({ theme }) => theme.buttonBg};
    color: #fff;
    font-size: 0.95rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    cursor: pointer;
    transition: background 0.2s ease;

    &:hover {
      background: ${({ theme }) => theme.buttonHover};
    }
  }
`;

const Notice = styled.p`
  color: ${({ theme }) => theme.muted};
  font-size: 0.9rem;
  text-align: center;
  padding: 2rem 0;
`;

type Video = {
  id: string;
  title: string;
  url: string;
};

type HomeProps = {
  darkMode: boolean;
  setDarkMode: (value: boolean) => void;
};

const Home: React.FC<HomeProps> = ({ darkMode, setDarkMode }) => {
  const [videos, setVideos] = useState<Video[]>(favorites);
  // Index into `videos` so the theater can offer next/previous.
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadFavorites = async () => {
    const favs = await getFavorites();
    const mapped = favs.map((fav: any) => ({
      id: fav.id,
      title: "Saved Video",
      url: fav.videoUrl,
    }));
    setVideos(mapped);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();

    const url = input.trim();
    if (!url) return;

    if (!user) {
      alert("Please sign in to save favorites.");
      return;
    }

    const videoId = getYouTubeId(url);
    if (!videoId) {
      alert("That doesn't look like a valid YouTube link.");
      return;
    }

    await saveFavorite(videoId, url);
    setInput("");
    // Re-fetch so the list reflects what's actually persisted.
    await loadFavorites();
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoading(false);

      if (currentUser) {
        await loadFavorites();
      } else {
        // Fallback to local JSON if not logged in
        setVideos(favorites);
      }
    });
    return () => unsubscribe();
  }, []);

  return (
    <Wrapper>
      <Container>
        <Header>
          <Marquee>
            <Title>My YouTube Favorites</Title>
            <Tagline>Now Showing</Tagline>
          </Marquee>
          <Actions>
            <ToggleButton onClick={() => setDarkMode(!darkMode)}>
              {darkMode ? "☀️ House Lights" : "🌙 Lights Down"}
            </ToggleButton>
            {user ? <LogoutButton /> : <LoginButton />}
          </Actions>
        </Header>

        <Form onSubmit={handleAdd}>
          <input
            type="url"
            placeholder="Paste a YouTube link..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            required
          />
          <button type="submit">Add</button>
        </Form>

        {loading ? (
          <Notice>Rolling film…</Notice>
        ) : videos.length === 0 ? (
          <Notice>No features booked yet. Paste a link above to start.</Notice>
        ) : (
          <VideoGrid
            videos={videos}
            onSelect={setActiveIndex}
            canFavorite={!!user}
          />
        )}
      </Container>

      {activeIndex !== null && videos[activeIndex] && (
        <Theater
          tracks={videos}
          startIndex={activeIndex}
          onClose={() => setActiveIndex(null)}
        />
      )}
    </Wrapper>
  );
};

export default Home;
