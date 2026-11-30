import React, { useContext, useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useUniversalGet } from '../api/UniversalGet';
import useDeletePriceOffer from '../hooks/useDeletePriceOffer';
import { PencilEditContext } from "./PencilEditProvider";

export const PriceOfferListContext = React.createContext(null);

const pageSize = 21;

function parsePageParam(rawPage) {
  const parsed = Number(rawPage);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function PriceOfferListProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

  // Jediný zdroj pravdy pre page je URL
  const page = parsePageParam(searchParams.get("page"));
  const offset = (page - 1) * pageSize;
  const [pageCount, setPageCount] = useState(0);

  const setPage = useCallback((nextPageOrUpdater) => {
    setSearchParams((prev) => {
      const current = parsePageParam(prev.get("page"));
      const rawNext = typeof nextPageOrUpdater === "function"
        ? nextPageOrUpdater(current)
        : nextPageOrUpdater;
      const nextPage = Math.max(1, Number(rawNext) || 1);

      if (nextPage === current) {
        return prev;
      }

      const next = new URLSearchParams(prev);
      if (nextPage <= 1) {
        next.delete("page");
      } else {
        next.set("page", String(nextPage));
      }
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // debounce, aby sa neposielal request pri každom stlačení klávesu
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearchTerm(searchTerm.trim()), 400);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  const prevSearchRef = useRef(debouncedSearchTerm);
  const pageBeforeSearchRef = useRef(null);

  useEffect(() => {
    if (prevSearchRef.current === debouncedSearchTerm) {
      return;
    }

    const wasEmpty = prevSearchRef.current === "";
    prevSearchRef.current = debouncedSearchTerm;

    if (!debouncedSearchTerm) {
      setPage(pageBeforeSearchRef.current ?? 1);
      pageBeforeSearchRef.current = null;
      return;
    }

    if (wasEmpty) {
      pageBeforeSearchRef.current = page;
    }

    setPage(1);
  }, [debouncedSearchTerm, page, setPage]);

  const queryParams = useMemo(
    () => (debouncedSearchTerm ? { searchTerm: debouncedSearchTerm, offset } : { offset }),
    [debouncedSearchTerm, offset]
  );

  const [data, isLoading, isFetching, error] = useUniversalGet('PRICE_OFFER', undefined, true, queryParams);
  const [priceOfferList, setPriceOfferListState] = useState([]);
  const { deletePriceOffer } = useDeletePriceOffer();
  const { setIsEditing } = useContext(PencilEditContext);

  const setPriceOfferList = useCallback((updater) => {
    setPriceOfferListState((prevData) => {
      const newData = typeof updater === 'function' ? updater(prevData) : updater;
      return newData.length > pageSize ? newData.slice(0, pageSize) : newData;
    });
  }, []);

  useEffect(() => {
    if (!data) {
      return;
    }

    setPageCount(Math.ceil(data.count / pageSize));
    setPriceOfferList(data.priceOffers);
  }, [data, setPriceOfferList]);

  const deleteFromContext = async (idList) => {
    const deletedIds = await deletePriceOffer(idList);

    if (!deletedIds || deletedIds.length === 0) {
      return;
    }

    setPriceOfferList(prev => prev.filter((offer) => !deletedIds.includes(offer.id)));

    pageBeforeSearchRef.current = null;
    setPage(1);
    setIsEditing(false);
  };

  return (
    <PriceOfferListContext.Provider value={{
        priceOffer: priceOfferList,
        isLoading,
        isFetching,
        error,
        setPriceOfferList,
        deleteFromContext,
        pageCount,
        page,
        setPage,
        searchTerm,
        setSearchTerm
      }}>
      {children}
    </PriceOfferListContext.Provider>
  );
}