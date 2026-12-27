package com.example.demo.repository;

import com.example.demo.entity.TaxCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TaxCategoryRepository extends JpaRepository<TaxCategory, Long> {

    List<TaxCategory> findByActiveTrueOrderByNameAsc();

    Optional<TaxCategory> findByIdAndActiveTrue(Long id);

    boolean existsByActiveTrue();
}
