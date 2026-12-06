import { Module } from "@nestjs/common";
import { ListasService } from "./listas.service";
import { CategoriasController, ColoresController, TallesController } from "./listas.controller";

@Module({ providers: [ListasService], controllers: [CategoriasController, TallesController, ColoresController], exports: [ListasService] })
export class ListasModule {}
