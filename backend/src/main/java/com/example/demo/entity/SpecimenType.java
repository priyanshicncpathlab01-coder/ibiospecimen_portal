package com.example.demo.entity;

/** Specimen / tissue types a company can request. Values must match SPECIMEN_TYPES in src/utils/constants.js. */
public enum SpecimenType {
    WHOLE_BLOOD,
    SERUM,
    PLASMA,
    FFPE_TISSUE,
    FROZEN_TISSUE,
    URINE,
    SALIVA,
    DNA_RNA,
    CELL_LINES,
    OTHER
}
