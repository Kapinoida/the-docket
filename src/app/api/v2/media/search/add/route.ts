import { NextResponse } from 'next/server';
import { createTMDBClient } from '@/media/lib/tmdb';
import { upsertMediaItem, getStats } from '@/media/lib/database';

interface MovieDetails {
  id: number;
  title: string;
  release_date: string;
  runtime: number;
  tagline: string;
  imdb_id: string;
  budget: number;
  revenue: number;
  genres: Array<{ id: number; name: string }>;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  vote_count: number;
  status: string;
}

interface TVDetails {
  id: number;
  name: string;
  first_air_date: string;
  episode_run_time: number[];
  tagline: string;
  number_of_seasons: number;
  number_of_episodes: number;
  genres: Array<{ id: number; name: string }>;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  vote_count: number;
  status: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tmdbId, mediaType } = body;

    if (!tmdbId || !mediaType) {
      return NextResponse.json(
        { error: 'tmdbId and mediaType are required' },
        { status: 400 }
      );
    }

    if (!['movie', 'tv'].includes(mediaType)) {
      return NextResponse.json(
        { error: 'mediaType must be "movie" or "tv"' },
        { status: 400 }
      );
    }

    const client = createTMDBClient();

    // Fetch details from TMDB
    let details: MovieDetails | TVDetails;
    if (mediaType === 'movie') {
      details = await client.getMovieDetails(tmdbId) as MovieDetails;
    } else {
      details = await client.getTVDetails(tmdbId) as TVDetails;
    }

    // Transform to our media item format
    const isMovie = mediaType === 'movie';
    const title = isMovie ? (details as MovieDetails).title : (details as TVDetails).name;
    const releaseDate = isMovie ? (details as MovieDetails).release_date : (details as TVDetails).first_air_date;
    const year = releaseDate ? parseInt(releaseDate.split('-')[0]) : null;
    const durationSeconds = isMovie 
      ? (details as MovieDetails).runtime * 60 
      : (details as TVDetails).episode_run_time?.[0] ? (details as TVDetails).episode_run_time[0] * 60 : null;

    const mediaItem = {
      title,
      subtitle: isMovie ? (details as MovieDetails).tagline : (details as TVDetails).tagline || null,
      media_type: mediaType as 'movie' | 'tv',
      creators: [], // TMDB doesn't provide directors/creators in basic details
      performers: [],
      series_name: null,
      series_position: null,
      year,
      genres: details.genres.map(g => g.name),
      duration_seconds: durationSeconds,
      image_url: client.getImageUrl(details.poster_path, 'w500'),
      description: details.overview || null,
      external_source: 'tmdb',
      external_id: tmdbId.toString(),
      metadata: {
        tmdbId: details.id,
        imdbId: isMovie ? (details as MovieDetails).imdb_id : null,
        voteAverage: details.vote_average,
        voteCount: details.vote_count,
        backdropUrl: client.getImageUrl(details.backdrop_path, 'w1280'),
        status: details.status,
        ...(isMovie ? {
          budget: (details as MovieDetails).budget,
          revenue: (details as MovieDetails).revenue,
        } : {
          numberOfSeasons: (details as TVDetails).number_of_seasons,
          numberOfEpisodes: (details as TVDetails).number_of_episodes,
        }),
      },
      status: 'wanted' as const,
      progress: 0,
      started_at: null,
      completed_at: null,
    };

    // Upsert to database
    const { item: saved } = await upsertMediaItem(mediaItem);
    const stats = await getStats();

    return NextResponse.json({
      success: true,
      item: saved,
      stats,
    });
  } catch (error) {
    console.error('TMDB add error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to add item' },
      { status: 500 }
    );
  }
}
