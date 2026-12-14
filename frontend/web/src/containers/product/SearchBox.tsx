// React
import { FC } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import { Input, message } from "antd";

// Redux
import { searchProductRequest } from "../../store/actions/actions";

const { Search } = Input;

export const SearchBox: FC = () => {
  const history = useHistory();
  const dispatch = useDispatch();

  const onSearch = (value: string) => {
    if (value && value.trim()) {
      const keyword = value.trim();
      dispatch(searchProductRequest({ keyword }));
      history.push(`/search/${encodeURIComponent(keyword)}`);
    } else {
      message.info("Menampilkan semua produk Pasar Arjawinangun");
      history.push(`/search`);
    }
  };

  return (
    <Search
      className="search"
      allowClear
      placeholder="Cari batik Cirebon, sepatu, kuliner, elektronik..."
      enterButton
      onSearch={onSearch}
    />
  );
};
