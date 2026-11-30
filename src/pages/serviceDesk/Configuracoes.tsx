import { useLocation } from "react-router-dom";
import { SdEmConstrucao } from "./EmConstrucao";
import { SD_CFG } from "./Layout";

export default function SdConfiguracoes() {
  const { pathname } = useLocation();
  const item = SD_CFG.find((i) => pathname.startsWith(i.to));
  return <SdEmConstrucao titulo={item?.label ?? "Configurações"} />;
}
