import React, { useContext, useEffect, useState, useCallback, useRef } from "react";
import { useUniversalGet } from '../api/UniversalGet';
import useDeletePriceOffer from '../hooks/useDeletePriceOffer';
import { PencilEditContext } from "./PencilEditProvider";

export const PriceOfferListContext = React.createContext(null);

const pageSize = 21;

export function PriceOfferListProvider({ children }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

  const [page, setPage] = useState(() => Number(sessionStorage.getItem("offerListPage")) || 1);
  const [offset, setOffset] = useState(() => (page - 1) * pageSize);
  const [pageCount, setPageCount] = useState(0);

  // debounce so we don't fire a request on every keystroke
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearchTerm(searchTerm.trim()), 400);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  // new search (or cleared search) -> always start from the first page
  const prevSearchRef = useRef(debouncedSearchTerm);

  useEffect(() => {
    if (prevSearchRef.current === debouncedSearchTerm) {
      return; // mount, or no real change -> keep restored page
    }

    if (debouncedSearchTerm === "") {
      const restoredPage = Number(sessionStorage.getItem("offerListPage")) || 1;
      setPage(restoredPage);
      setOffset((restoredPage - 1) * pageSize);
      
      return;
    }

    prevSearchRef.current = debouncedSearchTerm;
    setOffset(0);
    setPage(1);
  }, [debouncedSearchTerm]);

  // only persist the page when not searching
  useEffect(() => {
    if (!debouncedSearchTerm) {
      sessionStorage.setItem("offerListPage", String(page));
    }
  }, [page, debouncedSearchTerm]);

  // searchTerm takes priority: when present it is always part of the query
  const queryParams = debouncedSearchTerm
    ? { searchTerm: debouncedSearchTerm, offset }
    : { offset };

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

    setOffset(0);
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
        setOffset,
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